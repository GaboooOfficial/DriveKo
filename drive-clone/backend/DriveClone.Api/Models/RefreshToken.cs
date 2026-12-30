namespace DriveClone.Api.Models;

public class RefreshToken
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public User? Owner { get; set; }
    public required string TokenHash { get; set; }
    public DateTime ExpiresAt { get; set; }

    // Empty until the user logs out or the token is replaced.
    public DateTime? RevokedAt { get; set; }
}
