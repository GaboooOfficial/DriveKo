using System.Net;
using System.Threading.Channels;

namespace DriveClone.Api.Auth;

public record PasswordResetEmail(string To, string FirstName, string Token);

// Sends reset emails through Brevo in the background. The forgot password API replies
// straight away, so its speed does not reveal whether an email has an account.
public class PasswordResetEmails(
    IHttpClientFactory httpClients, IConfiguration configuration, IHostEnvironment environment,
    ILogger<PasswordResetEmails> logger) : BackgroundService
{
    private readonly Channel<PasswordResetEmail> _queue = Channel.CreateBounded<PasswordResetEmail>(100);

    // Returns false when the queue is full.
    public bool TryQueue(PasswordResetEmail email) => _queue.Writer.TryWrite(email);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var email in _queue.Reader.ReadAllAsync(stoppingToken))
        {
            try
            {
                await Send(email, stoppingToken);
            }
            catch (Exception ex) when (!stoppingToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Could not send a password reset email");
            }
        }
    }

    private async Task Send(PasswordResetEmail email, CancellationToken ct)
    {
        var link = $"{Setting("App:Url").TrimEnd('/')}/reset-password?token={email.Token}";

        // On a developer's computer without a Brevo key, show the link in the terminal instead.
        if (environment.IsDevelopment() && string.IsNullOrEmpty(configuration["Brevo:ApiKey"]))
        {
            logger.LogWarning("Brevo:ApiKey is not set, so no email was sent. Reset link: {Link}", link);
            return;
        }

        using var request = new HttpRequestMessage(HttpMethod.Post, Setting("Brevo:Url"));
        request.Headers.Add("api-key", Setting("Brevo:ApiKey"));
        request.Content = JsonContent.Create(new
        {
            sender = new { name = "DriveKo", email = Setting("Brevo:SenderEmail") },
            to = new[] { new { email = email.To } },
            subject = "Reset your DriveKo password",
            htmlContent = $"""
                <div style="background:#f1f6f4; padding:32px 16px; font-family:Arial, Helvetica, sans-serif; color:#17211e;">
                  <div style="max-width:480px; margin:0 auto; background:#ffffff; border-radius:12px; padding:32px;">
                    <p style="margin:0 0 24px; font-size:22px; font-weight:bold; color:#0b6e5f;">DriveKo</p>
                    <h1 style="margin:0 0 16px; font-size:22px;">Reset your password</h1>
                    <p style="margin:0 0 16px; font-size:16px; line-height:1.5;">Hi {WebUtility.HtmlEncode(email.FirstName)},</p>
                    <p style="margin:0 0 24px; font-size:16px; line-height:1.5;">We received a request to reset the password for your DriveKo account. Click the button to choose a new one.</p>
                    <p style="margin:0 0 24px;">
                      <a href="{WebUtility.HtmlEncode(link)}" style="display:inline-block; background:#0b6e5f; color:#ffffff; padding:14px 24px; border-radius:8px; font-size:16px; font-weight:bold; text-decoration:none;">Choose a new password</a>
                    </p>
                    <p style="margin:0 0 16px; font-size:14px; line-height:1.5; color:#56645f;">This link works once and expires in 30 minutes.</p>
                    <p style="margin:0; font-size:14px; line-height:1.5; color:#56645f;">If you didn't ask for this, you can ignore this email. Your password won't change.</p>
                  </div>
                </div>
                """
        });

        using var response = await httpClients.CreateClient().SendAsync(request, ct);
        if (response.IsSuccessStatusCode)
        {
            logger.LogInformation("Brevo accepted a password reset email");
            return;
        }
        logger.LogError("Brevo refused a password reset email: {Status} {Body}",
            (int)response.StatusCode, await response.Content.ReadAsStringAsync(ct));
    }

    private string Setting(string name) =>
        configuration[name] is { Length: > 0 } value
            ? value
            : throw new InvalidOperationException($"The setting {name} is missing.");
}
