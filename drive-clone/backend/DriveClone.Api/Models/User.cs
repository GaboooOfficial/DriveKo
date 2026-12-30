namespace DriveClone.Api.Models;

public class User
{
    public Guid Id { get; set; }
    public required string FirstName { get; set; }
    public required string LastName { get; set; }

    // Always saved in lowercase, so one address cannot register twice.
    public required string Email { get; set; }

    // The salted hash, never the password itself.
    public required string PasswordHash { get; set; }

    public DateTime CreatedAt { get; set; }
}
