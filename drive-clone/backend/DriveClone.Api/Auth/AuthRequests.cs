using System.ComponentModel.DataAnnotations;

namespace DriveClone.Api.Auth;

// What the client sends. The attributes are checked before the endpoint runs,
// and a request that breaks one gets a 400 reply that lists the problems.
public record RegisterRequest(
    [Required, StringLength(100)] string FirstName,
    [Required, StringLength(100)] string LastName,
    [Required, EmailAddress, StringLength(254)] string Email,
    [Required, StringLength(128, MinimumLength = 8)] string Password);

public record LoginRequest(
    [Required, StringLength(254)] string Email,
    [Required, StringLength(128)] string Password);

public record ForgotPasswordRequest(
    [Required, EmailAddress, StringLength(254)] string Email);

public record ResetPasswordRequest(
    [Required, StringLength(100)] string Token,
    [Required, StringLength(128, MinimumLength = 8)] string NewPassword);

// What the client gets back. The password hash is never included.
public record UserResponse(Guid Id, string FirstName, string LastName, string Email);

public record LoginResponse(string AccessToken, DateTime ExpiresAt, UserResponse User);
