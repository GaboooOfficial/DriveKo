using System.Security.Claims;
using Microsoft.IdentityModel.JsonWebTokens;

namespace DriveClone.Api.Auth;

public static class CurrentUser
{
    // The Id of the logged-in user, taken from the access token.
    // Use it only in endpoints that have RequireAuthorization().
    public static Guid GetUserId(this ClaimsPrincipal user) =>
        Guid.Parse(user.FindFirstValue(JwtRegisteredClaimNames.Sub)!);
}
