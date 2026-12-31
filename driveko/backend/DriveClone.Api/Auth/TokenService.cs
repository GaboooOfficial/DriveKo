using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace DriveClone.Api.Auth;

// Creates the two kinds of token that a login needs.
public class TokenService
{
    public const string Issuer = "drive-clone";
    public static readonly TimeSpan AccessTokenLifetime = TimeSpan.FromMinutes(15);
    public static readonly TimeSpan RefreshTokenLifetime = TimeSpan.FromDays(7);
    public static readonly TimeSpan ResetTokenLifetime = TimeSpan.FromMinutes(30);

    private readonly SymmetricSecurityKey _key;

    public TokenService(IConfiguration configuration)
    {
        var key = configuration["Jwt:Key"];
        if (key is null || Encoding.UTF8.GetByteCount(key) < 32)
        {
            throw new InvalidOperationException(
                "Jwt:Key is missing or shorter than 32 characters. See \"Run the backend\" in README.md.");
        }
        _key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(key));
    }

    // A signed JWT that says who the user is. It is not stored in the database.
    public (string Token, DateTime ExpiresAt) CreateAccessToken(Guid userId)
    {
        var expiresAt = DateTime.UtcNow.Add(AccessTokenLifetime);
        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = Issuer,
            Audience = Issuer,
            Subject = new ClaimsIdentity([new Claim(JwtRegisteredClaimNames.Sub, userId.ToString())]),
            Expires = expiresAt,
            SigningCredentials = new SigningCredentials(_key, SecurityAlgorithms.HmacSha256)
        });
        return (token, expiresAt);
    }

    // The rules an access token must pass before a protected endpoint runs.
    public TokenValidationParameters ValidationParameters => new()
    {
        ValidIssuer = Issuer,
        ValidAudience = Issuer,
        IssuerSigningKey = _key,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        ClockSkew = TimeSpan.FromSeconds(30)
    };

    // 32 random bytes. The user gets this value, and the database gets only its hash.
    public static string CreateRandomToken() => Base64UrlEncoder.Encode(RandomNumberGenerator.GetBytes(32));

    // A plain SHA-256 is enough here because the token is random and too long to guess.
    // Passwords are guessable, so they use the slow, salted PasswordHasher instead.
    public static string Hash(string token) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(token)));
}
