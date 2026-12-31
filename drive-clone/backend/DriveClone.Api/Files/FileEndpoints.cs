using System.ComponentModel.DataAnnotations;
using System.Security.Claims;
using Amazon.S3;
using Amazon.S3.Model;
using DriveClone.Api.Auth;
using System.Net;
using DriveClone.Api.Data;
using DriveClone.Api.Models;
using Microsoft.EntityFrameworkCore;
using Microsoft.Net.Http.Headers;

namespace DriveClone.Api.Files;

public record UploadUrlRequest(
    [Required, StringLength(255)] string ContentType,
    [Range(1, FileEndpoints.MaxFileSize)] long SizeBytes);

public record UploadUrlResponse(Guid UploadId, string Url);

public static class FileEndpoints
{
    public const long MaxFileSize = 100 * 1024 * 1024; // 100 MB
    public static void MapFileEndpoints(this WebApplication app)
    {
        var files = app.MapGroup("/api/files").RequireAuthorization();
        files.MapPost("/upload-url", CreateUploadUrl);
        files.MapPost("/", SaveFile);
        files.MapGet("/", ListFiles);
        files.MapGet("/{id:guid}/url", GetFileUrl);
        files.MapPatch("/{id:guid}", RenameFile);
        files.MapDelete("/{id:guid}", DeleteFile);
    }

    private static async Task<IResult> ListFiles(
        ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        var userId = user.GetUserId();

        var files = await db.Files
            .Where(f => f.OwnerId == userId)
            .OrderByDescending(f => f.CreatedAt)
            .Select(f => new FileResponse(
                f.Id, f.FileName, f.ContentType, f.SizeBytes, f.CreatedAt, f.UpdatedAt))
            .ToListAsync(ct);

        return Results.Ok(files);
    }

    private static async Task<IResult> GetFileUrl(
    Guid id, ClaimsPrincipal user, AppDbContext db,
    IAmazonS3 r2, IConfiguration config, CancellationToken ct, bool download = false)
    {
        var userId = user.GetUserId();
        var file = await db.Files.SingleOrDefaultAsync(f => f.Id == id && f.OwnerId == userId, ct);
        if (file is null)
        {
            return Results.Problem("File not found.", statusCode: 404);
        }
        // "attachment" saves the file, and "inline" opens it in the browser.
        var disposition = new ContentDispositionHeaderValue(download ? "attachment" : "inline");
        disposition.SetHttpFileName(file.FileName);

        var url = r2.GetPreSignedURL(new GetPreSignedUrlRequest
        {
            BucketName = config["R2:BucketName"],
            Key = file.ObjectKey,
            Verb = HttpVerb.GET,
            Expires = DateTime.UtcNow.AddMinutes(10),
            ResponseHeaderOverrides = { ContentDisposition = disposition.ToString() }
        });
        return Results.Ok(new FileUrlResponse(url));
    }

    private static async Task<IResult> RenameFile(
    Guid id, RenameFileRequest request, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
    {
        // Find the file, but only if this user owns it.
        var userId = user.GetUserId();
        var file = await db.Files.SingleOrDefaultAsync(f => f.Id == id && f.OwnerId == userId, ct);
        if (file is null)
        {
            return Results.Problem("File not found.", statusCode: 404);
        }
        // Change the row, then save it.
        file.FileName = request.FileName;
        file.UpdatedAt = DateTime.UtcNow;
        await db.SaveChangesAsync(ct);

        return Results.Ok(new FileResponse(
            file.Id, file.FileName, file.ContentType, file.SizeBytes, file.CreatedAt, file.UpdatedAt));
    }

    private static async Task<IResult> DeleteFile(
        Guid id, ClaimsPrincipal user, AppDbContext db,
        IAmazonS3 r2, IConfiguration config, CancellationToken ct)
    {
        var userId = user.GetUserId();
        var file = await db.Files.SingleOrDefaultAsync(f => f.Id == id && f.OwnerId == userId, ct);
        if (file is null)
        {
            return Results.Problem("File not found.", statusCode: 404);
        }
        db.Files.Remove(file);
        await db.SaveChangesAsync(ct);

        await r2.DeleteObjectAsync(config["R2:BucketName"], file.ObjectKey, ct);

        return Results.NoContent();
    }
    private static async Task<IResult> SaveFile(
    SaveFileRequest request, ClaimsPrincipal user, AppDbContext db,
    IAmazonS3 r2, IConfiguration config, CancellationToken ct)
    {
        var userId = user.GetUserId();
        var key = $"{userId}/{request.UploadId}";
        var bucketName = config["R2:BucketName"];
        GetObjectMetadataResponse details;
        try
        {
            details = await r2.GetObjectMetadataAsync(bucketName, key, ct);
        }
        catch (AmazonS3Exception ex) when (ex.StatusCode == HttpStatusCode.NotFound)
        {
            return Results.Problem("The file was not uploaded.", statusCode: 400);
        }

        if (details.ContentLength > MaxFileSize)
        {
            await r2.DeleteObjectAsync(bucketName, key, ct);
            return Results.Problem("File exceeds maximum size of 100 MB.", statusCode: 400);
        }
        if (await db.Files.AnyAsync(f => f.ObjectKey == key, ct))
        {
            return Results.Problem("This file is already saved.", statusCode: 409);
        }
        var now = DateTime.UtcNow;
        var storedFile = new StoredFile
        {
            Id = Guid.NewGuid(),
            OwnerId = userId,
            FileName = request.FileName,
            ContentType = details.Headers.ContentType,
            SizeBytes = details.ContentLength,
            ObjectKey = key,
            CreatedAt = now,
            UpdatedAt = now
        };

        db.Files.Add(storedFile);
        await db.SaveChangesAsync(ct);
        return Results.Json(new FileResponse(
            storedFile.Id,
            storedFile.FileName,
            storedFile.ContentType,
            storedFile.SizeBytes,
            storedFile.CreatedAt,
            storedFile.UpdatedAt), statusCode: 201);
    }


    private static IResult CreateUploadUrl(
        UploadUrlRequest request, ClaimsPrincipal user, IAmazonS3 r2, IConfiguration config)
    {

        var uploadId = Guid.NewGuid();

        var userId = user.GetUserId();
        var key = $"{userId}/{uploadId}";

        var bucketName = config["R2:BucketName"];
        var url = r2.GetPreSignedURL(new GetPreSignedUrlRequest
        {
            BucketName = bucketName,
            Key = key,
            Verb = HttpVerb.PUT,
            ContentType = request.ContentType,
            Expires = DateTime.UtcNow.AddMinutes(10)
        });

        return Results.Ok(new UploadUrlResponse(uploadId, url));
    }
    public record SaveFileRequest(
    Guid UploadId,
    [Required, StringLength(255)] string FileName);

    public record FileResponse(
        Guid Id, string FileName, string ContentType, long SizeBytes, DateTime CreatedAt, DateTime UpdatedAt);

    public record FileUrlResponse(string Url);
    public record RenameFileRequest([Required, StringLength(255)] string FileName);
}