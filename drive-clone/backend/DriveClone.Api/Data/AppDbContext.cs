using DriveClone.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace DriveClone.Api.Data;

// Maps the C# classes to the tables and column names in the ERD.
public class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();
    public DbSet<StoredFile> Files => Set<StoredFile>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<PasswordResetToken> PasswordResetTokens => Set<PasswordResetToken>();

    protected override void OnModelCreating(ModelBuilder model)
    {
        model.Entity<User>(user =>
        {
            user.ToTable("Users");
            user.Property(u => u.FirstName).HasColumnName("First_Name").HasMaxLength(100);
            user.Property(u => u.LastName).HasColumnName("Last_Name").HasMaxLength(100);
            user.Property(u => u.Email).HasMaxLength(254);
            user.Property(u => u.PasswordHash).HasColumnName("Password_Hash");
            user.Property(u => u.CreatedAt).HasColumnName("Created_At").HasDefaultValueSql("now()");
            user.HasIndex(u => u.Email).IsUnique();
        });

        model.Entity<StoredFile>(file =>
        {
            file.ToTable("Files");
            file.Property(f => f.FileName).HasColumnName("File_Name").HasMaxLength(255);
            file.Property(f => f.ContentType).HasColumnName("Content_Type").HasMaxLength(255);
            file.Property(f => f.ObjectKey).HasColumnName("Object_Key").HasMaxLength(1024);
            file.Property(f => f.SizeBytes).HasColumnName("Size_Bytes");
            file.Property(f => f.CreatedAt).HasColumnName("Created_At").HasDefaultValueSql("now()");
            file.Property(f => f.UpdatedAt).HasColumnName("Updated_At").HasDefaultValueSql("now()");
            file.HasIndex(f => f.ObjectKey).IsUnique();

            // A user who still has files cannot be deleted. Otherwise the rows
            // would go and the files would be left behind in R2.
            file.HasOne(f => f.Owner).WithMany().HasForeignKey(f => f.OwnerId)
                .OnDelete(DeleteBehavior.Restrict);
        });

        model.Entity<RefreshToken>(token =>
        {
            token.ToTable("RefreshTokens");
            token.Property(t => t.TokenHash).HasColumnName("Token_Hash");
            token.Property(t => t.ExpiresAt).HasColumnName("Expires_At");
            token.Property(t => t.RevokedAt).HasColumnName("Revoked_At");
            token.HasIndex(t => t.TokenHash).IsUnique();
            token.HasOne(t => t.Owner).WithMany().HasForeignKey(t => t.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);
        });

        model.Entity<PasswordResetToken>(token =>
        {
            token.ToTable("PasswordResetTokens");
            token.Property(t => t.TokenHash).HasColumnName("Token_Hash");
            token.Property(t => t.ExpiresAt).HasColumnName("Expires_At");
            token.Property(t => t.UsedAt).HasColumnName("Used_At");
            token.HasIndex(t => t.TokenHash).IsUnique();
            token.HasOne(t => t.Owner).WithMany().HasForeignKey(t => t.OwnerId)
                .OnDelete(DeleteBehavior.Cascade);
        });
    }
}
