using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using System.Threading.RateLimiting;
using DriveClone.Api.Auth;
using DriveClone.Api.Data;
using DriveClone.Api.Files;
using DriveClone.Api.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Database")
    ?? throw new InvalidOperationException(
        "The database connection string is missing. Set it with: " +
        "dotnet user-secrets set \"ConnectionStrings:Database\" \"<your connection string>\"");

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

builder.Services.AddValidation();
builder.Services.AddProblemDetails();
builder.Services.AddSingleton<IPasswordHasher<User>, PasswordHasher<User>>();
builder.Services.AddSingleton<TokenService>();

// One object both queues the emails and sends them in the background.
builder.Services.AddHttpClient();
builder.Services.AddSingleton<PasswordResetEmails>();
builder.Services.AddHostedService(services => services.GetRequiredService<PasswordResetEmails>());

// Endpoints with RequireAuthorization() need a valid access token.
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
builder.Services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
    .Configure<TokenService>((options, tokens) =>
    {
        options.MapInboundClaims = false;
        options.TokenValidationParameters = tokens.ValidationParameters;
    });
builder.Services.AddAuthorization();

// Each IP address gets 10 auth requests a minute, which slows down password guessing.
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy(AuthEndpoints.RateLimitPolicy, http =>
        RateLimitPartition.GetFixedWindowLimiter(
// On Render, the visitor's address is in this header. On your laptop, it comes from the connection.
http.Request.Headers["CF-Connecting-IP"].FirstOrDefault()
    ?? http.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions { PermitLimit = 10, Window = TimeSpan.FromMinutes(1) }));
});

// The connection to Cloudflare R2, where the files are stored.
builder.Services.AddSingleton<IAmazonS3>(services =>
{
    var config = services.GetRequiredService<IConfiguration>();
    return new AmazonS3Client(
        new BasicAWSCredentials(config["R2:AccessKeyId"], config["R2:SecretAccessKey"]),
        new AmazonS3Config
        {
            ServiceURL = config["R2:Endpoint"],
            AuthenticationRegion = "auto",
            ForcePathStyle = true
        });
});

var app = builder.Build();

// Stops the app at startup if the JWT key is missing, not at the first login.
app.Services.GetRequiredService<TokenService>();

app.UseExceptionHandler(new ExceptionHandlerOptions
{
    // A request with broken JSON is the client's mistake (400), not a server error (500).
    StatusCodeSelector = ex => ex is BadHttpRequestException bad
        ? bad.StatusCode
        : StatusCodes.Status500InternalServerError
});
app.UseStatusCodePages();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapAuthEndpoints();
app.MapFileEndpoints();

// Runs a real query, so it fails if Supabase cannot be reached.
app.MapGet("/api/health", async (AppDbContext db, ILogger<Program> logger, CancellationToken ct) =>
{
    try
    {
        await db.Database.ExecuteSqlRawAsync("SELECT 1", ct);
        return Results.Ok(new { status = "ok", database = "connected" });
    }
    catch (Exception ex) when (ex is not OperationCanceledException)
    {
        logger.LogError(ex, "Could not connect to the database");
        return Results.Json(new { status = "error", database = "not connected" }, statusCode: 503);
    }
});

// Checks the R2 settings. It only exists on your own computer, not on the live site.
if (app.Environment.IsDevelopment())
{
    app.MapGet("/api/health/storage", async (IAmazonS3 r2, IConfiguration config) =>
    {
        try
        {
            await r2.ListObjectsV2Async(new ListObjectsV2Request { BucketName = config["R2:BucketName"], MaxKeys = 1 });
            return Results.Ok(new { status = "ok", storage = "connected" });
        }
        catch (Exception ex)
        {
            return Results.Json(new { status = "error", reason = ex.Message }, statusCode: 503);
        }
    });
}
// The live site: serves the React app from wwwroot, which the Dockerfile fills.
var webFiles = new StaticFileOptions
{
    // Files in /assets get a new name when they change, so browsers can keep them.
    OnPrepareResponse = file => file.Context.Response.Headers.CacheControl =
        file.Context.Request.Path.StartsWithSegments("/assets") ? "public, max-age=31536000, immutable" : "no-cache"
};
app.UseStaticFiles(webFiles);
app.MapFallback("/api/{*path}", () => Results.NotFound());
app.MapFallbackToFile("index.html", webFiles); // Pages such as /reset-password.

app.Run();
