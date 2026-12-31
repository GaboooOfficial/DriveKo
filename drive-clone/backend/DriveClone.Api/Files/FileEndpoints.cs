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
        //files.MapPatch("/{id:guid}", RenameFile);
        //files.MapDelete("/{id:guid}", DeleteFile);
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

        // 1. Get the logged-in user's ID.
        // 2. Find the file with this id that belongs to this user. Call it "file".
        // 3. If there isn't one, return 404.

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

        // 4. Return 200 with a FileUrlResponse.
        return Results.Ok(new FileUrlResponse(url));
    }

   /* private static async Task<IResult> RenameFile(
    Guid id, RenameFileRequest request, ClaimsPrincipal user, AppDbContext db, CancellationToken ct)
{
    // 1. Get the user ID, find the file, return 404 if it's missing.
    // 2. Set file.FileName to the new name, and file.UpdatedAt to now.
    // 3. Save.
    // 4. Return 200 with a FileResponse.
}

private static async Task<IResult> DeleteFile(
    Guid id, ClaimsPrincipal user, AppDbContext db,
    IAmazonS3 r2, IConfiguration config, CancellationToken ct)
{
    // 1. Get the user ID, find the file, return 404 if it's missing.
    // 2. Remove the row and save.
    // 3. Delete the file from R2.
    // 4. Return 204.
}*/
    private static async Task<IResult> SaveFile(
    SaveFileRequest request, ClaimsPrincipal user, AppDbContext db,
    IAmazonS3 r2, IConfiguration config, CancellationToken ct)
    {
        // 1. Build the same key again from the logged-in user's ID and request.UploadId.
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

        // 2. If details.ContentLength is over MaxFileSize, delete the file from R2 and return 400.
        if (details.ContentLength > MaxFileSize)
        {
            await r2.DeleteObjectAsync(bucketName, key, ct);
            return Results.Problem("File exceeds maximum size of 100 MB.", statusCode: 400);
        }

        // 3. If a row with this ObjectKey already exists, return 409.
        if (await db.Files.AnyAsync(f => f.ObjectKey == key, ct))
        {
            return Results.Problem("This file is already saved.", statusCode: 409);
        }

        // 4. Create a StoredFile, add it to db.Files and save.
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

        // 5. Return 201 with a FileResponse.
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
        // 1. Make a random upload ID.
        var uploadId = Guid.NewGuid();
        // 2. Build the object key: userId/uploadId.
        var userId = user.GetUserId();
        var key = $"{userId}/{uploadId}";
        // 3. Ask R2 for a PUT link that expires in 10 minutes.
        var bucketName = config["R2:BucketName"];
        var url = r2.GetPreSignedURL(new GetPreSignedUrlRequest
        {
            BucketName = bucketName,
            Key = key,
            Verb = HttpVerb.PUT,
            ContentType = request.ContentType,
            Expires = DateTime.UtcNow.AddMinutes(10)
        });
        // 4. Return the upload ID and the link.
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