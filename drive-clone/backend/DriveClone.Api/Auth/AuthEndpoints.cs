using System.Security.Claims;
using DriveClone.Api.Data;
using DriveClone.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace DriveClone.Api.Auth;

public static class AuthEndpoints
{
    public const string RateLimitPolicy = "auth";
    private const string RefreshCookie = "refresh_token";

    // Two browser tabs can refresh at the same moment. A token that was replaced only
    // seconds ago is treated as that, not as a stolen token.
    private static readonly TimeSpan ReuseGracePeriod = TimeSpan.FromSeconds(10);

    public static void MapAuthEndpoints(this WebApplication app)
    {
        var auth = app.MapGroup("/api/auth");

        // These accept guesses (a password or an email), so they are rate limited.
        var limited = auth.MapGroup("").RequireRateLimiting(RateLimitPolicy);
        limited.MapPost("/register", Register);
        limited.MapPost("/login", Login);
        limited.MapPost("/forgot-password", ForgotPassword);
        limited.MapPost("/reset-password", ResetPassword);

        auth.MapPost("/refresh", Refresh);
        auth.MapPost("/logout", Logout);
        auth.MapGet("/me", Me).RequireAuthorization();
    }

    private static async Task<IResult> Register(
        RegisterRequest request, AppDbContext db, IPasswordHasher<User> hasher, CancellationToken ct)
    {
        var user = new User
        {
            FirstName = request.FirstName.Trim(),
            LastName = request.LastName.Trim(),
            Email = NormalizeEmail(request.Email),
            PasswordHash = ""
        };

        // Makes a new random salt, hashes the password with it, and returns both in one string.
        user.PasswordHash = hasher.HashPassword(user, request.Password);
        db.Users.Add(user);

        try
        {
            await db.SaveChangesAsync(ct);
        }
        // The unique index on Email decides, so two requests at the same moment cannot both win.
        catch (DbUpdateException ex) when (ex.InnerException is PostgresException
            { SqlState: PostgresErrorCodes.UniqueViolation })
        {
            return Results.Problem("An account with this email already exists.", statusCode: 409);
        }

        return Results.Json(ToResponse(user), statusCode: 201);
    }

    private static async Task<IResult> Login(
        LoginRequest request, AppDbContext db, IPasswordHasher<User> hasher, TokenService tokens,
        HttpContext http, CancellationToken ct)
    {
        var email = NormalizeEmail(request.Email);
        var user = await db.Users.SingleOrDefaultAsync(u => u.Email == email, ct);

        if (user is null)
        {
            // Do the same slow work as a real check. A quick reply would reveal
            // that the email has no account.
            hasher.HashPassword(null!, request.Password);
            return WrongEmailOrPassword();
        }

        var result = hasher.VerifyHashedPassword(user, user.PasswordHash, request.Password);
        if (result == PasswordVerificationResult.Failed)
        {
            return WrongEmailOrPassword();
        }
        if (result == PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = hasher.HashPassword(user, request.Password);
        }

        return await StartSession(user, db, tokens, http, ct);
    }

    private static async Task<IResult> Refresh(
        AppDbContext db, TokenService tokens, HttpContext http, CancellationToken ct)
    {
        if (http.Request.Cookies[RefreshCookie] is not { Length: > 0 } cookie)
        {
            return PleaseLogIn();
        }

        var now = DateTime.UtcNow;
        var hash = TokenService.Hash(cookie);
        var token = await db.RefreshTokens.AsNoTracking().Include(t => t.Owner)
            .SingleOrDefaultAsync(t => t.TokenHash == hash, ct);

        if (token is null || token.ExpiresAt <= now)
        {
            DeleteRefreshCookie(http);
            return PleaseLogIn();
        }

        if (token.RevokedAt is { } revokedAt)
        {
            if (now - revokedAt > ReuseGracePeriod)
            {
                // Someone is using an old token, so it may be stolen. Log the user out everywhere.
                await RevokeRefreshTokens(token.OwnerId, db, ct);
                DeleteRefreshCookie(http);
            }
            return PleaseLogIn();
        }

        // Revoke the old token and save the new one together, or do neither.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        var revoked = await db.RefreshTokens
            .Where(t => t.Id == token.Id && t.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.RevokedAt, now), ct);
        if (revoked == 0)
        {
            return PleaseLogIn(); // Another request used this token first.
        }
        var response = await StartSession(token.Owner!, db, tokens, http, ct);
        await transaction.CommitAsync(ct);
        return response;
    }

    private static async Task<IResult> Logout(AppDbContext db, HttpContext http, CancellationToken ct)
    {
        if (http.Request.Cookies[RefreshCookie] is { Length: > 0 } cookie)
        {
            var hash = TokenService.Hash(cookie);
            await db.RefreshTokens
                .Where(t => t.TokenHash == hash && t.RevokedAt == null)
                .ExecuteUpdateAsync(set => set.SetProperty(t => t.RevokedAt, DateTime.UtcNow), ct);
        }
        DeleteRefreshCookie(http);
        return Results.NoContent();
    }

    private static async Task<IResult> ForgotPassword(
        ForgotPasswordRequest request, AppDbContext db, PasswordResetEmails emails, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var email = NormalizeEmail(request.Email);
        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Email == email, ct);

        // At most one email a minute for each user, so nobody can flood an inbox.
        var newestAllowed = now.Add(TokenService.ResetTokenLifetime).AddMinutes(-1);
        if (user is not null &&
            !await db.PasswordResetTokens.AnyAsync(t => t.OwnerId == user.Id && t.ExpiresAt > newestAllowed, ct))
        {
            var token = TokenService.CreateRandomToken();
            db.PasswordResetTokens.Add(new PasswordResetToken
            {
                OwnerId = user.Id,
                TokenHash = TokenService.Hash(token),
                ExpiresAt = now.Add(TokenService.ResetTokenLifetime)
            });
            await db.SaveChangesAsync(ct);
            emails.TryQueue(new PasswordResetEmail(user.Email, user.FirstName, token));
        }

        // The same reply either way, so nobody can test which emails have accounts.
        return Results.Ok(new { message = "If this email has an account, a reset link is on its way." });
    }

    private static async Task<IResult> ResetPassword(
        ResetPasswordRequest request, AppDbContext db, IPasswordHasher<User> hasher, CancellationToken ct)
    {
        var now = DateTime.UtcNow;
        var hash = TokenService.Hash(request.Token);

        await using var transaction = await db.Database.BeginTransactionAsync(ct);

        // Checks and uses up the token in one step, so a link cannot work twice.
        var used = await db.PasswordResetTokens
            .Where(t => t.TokenHash == hash && t.UsedAt == null && t.ExpiresAt > now)
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.UsedAt, now), ct);
        if (used == 0)
        {
            return Results.Problem("This reset link is invalid or has expired.", statusCode: 400);
        }

        var user = await db.PasswordResetTokens
            .Where(t => t.TokenHash == hash).Select(t => t.Owner!).SingleAsync(ct);
        user.PasswordHash = hasher.HashPassword(user, request.NewPassword);
        await db.SaveChangesAsync(ct);

        // Cancel any other reset links, and log the user out on every device.
        await db.PasswordResetTokens
            .Where(t => t.OwnerId == user.Id && t.UsedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.UsedAt, now), ct);
        await RevokeRefreshTokens(user.Id, db, ct);

        await transaction.CommitAsync(ct);
        return Results.NoContent();
    }

    private static async Task<IResult> Me(ClaimsPrincipal principal, AppDbContext db, CancellationToken ct)
    {
        var userId = principal.GetUserId();
        var user = await db.Users.AsNoTracking().SingleOrDefaultAsync(u => u.Id == userId, ct);
        return user is null ? PleaseLogIn() : Results.Ok(ToResponse(user));
    }

    // Saves a new refresh token, sets its cookie and returns a new access token.
    private static async Task<IResult> StartSession(
        User user, AppDbContext db, TokenService tokens, HttpContext http, CancellationToken ct)
    {
        var refreshToken = TokenService.CreateRandomToken();
        var refreshExpiresAt = DateTime.UtcNow.Add(TokenService.RefreshTokenLifetime);
        db.RefreshTokens.Add(new RefreshToken
        {
            OwnerId = user.Id,
            TokenHash = TokenService.Hash(refreshToken),
            ExpiresAt = refreshExpiresAt
        });
        await db.SaveChangesAsync(ct);

        http.Response.Cookies.Append(RefreshCookie, refreshToken, RefreshCookieOptions(refreshExpiresAt));
        var (accessToken, expiresAt) = tokens.CreateAccessToken(user.Id);
        return Results.Ok(new LoginResponse(accessToken, expiresAt, ToResponse(user)));
    }

    private static Task RevokeRefreshTokens(Guid userId, AppDbContext db, CancellationToken ct) =>
        db.RefreshTokens
            .Where(t => t.OwnerId == userId && t.RevokedAt == null)
            .ExecuteUpdateAsync(set => set.SetProperty(t => t.RevokedAt, DateTime.UtcNow), ct);

    private static IResult WrongEmailOrPassword() =>
        Results.Problem("The email or password is incorrect.", statusCode: 401);

    private static IResult PleaseLogIn() =>
        Results.Problem("Please log in again.", statusCode: 401);

    private static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private static UserResponse ToResponse(User user) =>
        new(user.Id, user.FirstName, user.LastName, user.Email);

    private static void DeleteRefreshCookie(HttpContext http) =>
        http.Response.Cookies.Delete(RefreshCookie, RefreshCookieOptions());

    // HttpOnly keeps the cookie away from JavaScript, and Path sends it only to the auth APIs.
    private static CookieOptions RefreshCookieOptions(DateTime? expiresAt = null) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = "/api/auth",
        Expires = expiresAt
    };
}
