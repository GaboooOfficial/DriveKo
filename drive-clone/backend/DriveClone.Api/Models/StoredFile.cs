namespace DriveClone.Api.Models;

// A row in the Files table. The name avoids a clash with System.IO.File.
public class StoredFile
{
    public Guid Id { get; set; }
    public Guid OwnerId { get; set; }
    public User? Owner { get; set; }
    public required string FileName { get; set; }
    public required string ContentType { get; set; }

    // Where the file itself is stored in Cloudflare R2.
    public required string ObjectKey { get; set; }

    public long SizeBytes { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime UpdatedAt { get; set; }
}
