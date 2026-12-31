namespace DriveClone.Api.Models;

public class PasswordResetToken
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public User? Owner { get; set; }
    public required string TokenHash { get; set; }
    public DateTime ExpiresAt { get; set; }

    // Empty until the reset link is used, so a link works only once.
    public DateTime? UsedAt { get; set; }
}
