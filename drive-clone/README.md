# Drive clone

A web app where users log in, then upload, view, download and delete their own files.

- **Backend:** ASP.NET Core (.NET 10), in `backend/DriveClone.Api`
- **Database:** Postgres on Supabase
- **File storage:** Cloudflare R2
- **Frontend:** React with TypeScript (not added yet)

## Run the backend

You need the .NET 10 SDK and a Supabase project. Run every command from `backend/DriveClone.Api`.

1. In Supabase, click **Connect** and find the **Session pooler** details (port 5432). Copy the host and the user.
2. Save the connection string on your computer. Replace the three parts in capitals.

   ```
   dotnet user-secrets set "ConnectionStrings:Database" "Host=HOST;Port=5432;Database=postgres;Username=USER;Password=PASSWORD;SSL Mode=Require"
   ```

   This is saved outside the project folder, so it is never pushed to GitHub. If your password contains a `;`, `"` or `$`, reset it in Supabase to one with only letters and numbers.
3. Create the key that signs access tokens. You only do this once.

   ```
   dotnet user-secrets set "Jwt:Key" "$(openssl rand -base64 48)"
   ```

   Run it in Git Bash. PowerShell does not come with `openssl`.
4. Connect Brevo, which sends the password reset emails. Use a sender address that you verified in Brevo.

   ```
   dotnet user-secrets set "Brevo:SenderEmail" "YOUR_SENDER_EMAIL"
   dotnet user-secrets set "Brevo:ApiKey" "YOUR_API_KEY"
   ```

   You can skip this at first. Without a key, the API prints the reset link in the terminal instead.
5. Create the tables.

   ```
   dotnet tool restore
   dotnet ef database update
   ```
6. Start the API.

   ```
   dotnet run
   ```
7. Open http://localhost:5158/api/health. It should show `"database":"connected"`.

If Windows says a file "came from another computer and might be blocked", run this and try again:

```
powershell -Command "Get-ChildItem -Recurse | Unblock-File"
```

## Try the auth APIs

Leave the API running and use a second Git Bash terminal. Use a made-up password, not a real one.

Register:

```
curl -i http://localhost:5158/api/auth/register -H "Content-Type: application/json" -d '{"firstName":"Test","lastName":"One","email":"one@example.com","password":"password123"}'
```

Log in:

```
curl -i http://localhost:5158/api/auth/login -H "Content-Type: application/json" -d '{"email":"one@example.com","password":"password123"}'
```

| Request | Expected reply |
|---|---|
| Register a new email | `201` and the user, without a password |
| Register the same email again | `409` |
| Register with a short password | `400` and the reason |
| Log in with the right password | `200`, an `accessToken` and a `refresh_token` cookie |
| Log in with the wrong password | `401` |
| More than 10 register, login, forgot or reset requests in a minute | `429`, wait a minute |

Refresh, log out, then try to refresh again. The first line logs in and saves the cookie in a file outside the project:

```
curl -c ~/cookies.txt http://localhost:5158/api/auth/login -H "Content-Type: application/json" -d '{"email":"one@example.com","password":"password123"}'
curl -i -b ~/cookies.txt -c ~/cookies.txt -X POST http://localhost:5158/api/auth/refresh
curl -i -b ~/cookies.txt -X POST http://localhost:5158/api/auth/logout
curl -i -b ~/cookies.txt -X POST http://localhost:5158/api/auth/refresh
rm ~/cookies.txt
```

Expected: refresh `200`, logout `204`, second refresh `401`.

Forgot password. To get the email, first register a user with an address you can open:

```
curl -i http://localhost:5158/api/auth/forgot-password -H "Content-Type: application/json" -d '{"email":"YOUR_EMAIL"}'
```

The page behind the link does not exist until the frontend is built. Copy the part after `token=` from the address bar and use it here. The first try returns `204`, and the same command again returns `400`:

```
curl -i http://localhost:5158/api/auth/reset-password -H "Content-Type: application/json" -d '{"token":"TOKEN","newPassword":"newpassword123"}'
```

Check that an endpoint needs a login. Without a token this returns `401`:

```
curl -i http://localhost:5158/api/auth/me
```

With the `accessToken` from a login, it returns `200` and the user:

```
curl -i http://localhost:5158/api/auth/me -H "Authorization: Bearer ACCESS_TOKEN"
```

## Protect a new API

Add `.RequireAuthorization()` to the endpoint. Then `user.GetUserId()` gives the Id of the logged-in user, where `user` is a `ClaimsPrincipal` parameter. `Me` in `Auth/AuthEndpoints.cs` is a short example.

## Change the tables

Edit the classes in `Models` or the mapping in `Data/AppDbContext.cs`, then run:

```
dotnet ef migrations add DescribeTheChange
dotnet ef database update
```

New tables also need `ENABLE ROW LEVEL SECURITY` in their migration. See the `CreateTables` migration.
