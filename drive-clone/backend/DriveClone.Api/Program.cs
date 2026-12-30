using DriveClone.Api.Data;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Database")
    ?? throw new InvalidOperationException(
        "The database connection string is missing. Set it with: " +
        "dotnet user-secrets set \"ConnectionStrings:Database\" \"<your connection string>\"");

builder.Services.AddDbContext<AppDbContext>(options => options.UseNpgsql(connectionString));

var app = builder.Build();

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

app.Run();
