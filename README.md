# DriveKo

A small Google Drive clone. Users create an account, then upload, view, download, rename and delete their own files.

## Features

- Register, log in, log out and reset a forgotten password by email
- Upload files up to 100 MB, with a progress bar
- View, download, rename and delete files
- Each user sees only their own files
- Works on laptops and phones

## Built with

| Part | Technology |
|---|---|
| Frontend | React, TypeScript and Vite |
| Backend | ASP.NET Core (.NET 10) and Entity Framework Core |
| Database | Postgres on Supabase |
| File storage | Cloudflare R2 |
| Email | Brevo |

## How it works

- **Files go straight from the browser to R2.** The API creates a temporary upload link, then checks the file in R2 and saves its details in the database.
- **Passwords are salted and hashed.** The real password is never stored.
- **Logins use two tokens.** The access token lasts 15 minutes and stays in memory. The refresh token lasts 7 days, is kept in an HttpOnly cookie, and works once.

## Run it on your computer

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download), [Node.js](https://nodejs.org) 22.22 or newer, a Supabase project and a Cloudflare R2 bucket. On Windows, use Git Bash.

### 1. Save the settings

Run these from `driveko/backend/DriveClone.Api`, and replace the parts in capitals. They are saved outside the project folder, so they are never pushed to GitHub.

```bash
# Supabase: click Connect, then use the Session pooler details
dotnet user-secrets set "ConnectionStrings:Database" "Host=HOST;Port=5432;Database=postgres;Username=USER;Password=PASSWORD;SSL Mode=Require"

# The key that signs access tokens
dotnet user-secrets set "Jwt:Key" "$(openssl rand -base64 48)"

# Cloudflare R2
dotnet user-secrets set "R2:Endpoint" "https://ACCOUNT_ID.r2.cloudflarestorage.com"
dotnet user-secrets set "R2:BucketName" "BUCKET_NAME"
dotnet user-secrets set "R2:AccessKeyId" "ACCESS_KEY_ID"
dotnet user-secrets set "R2:SecretAccessKey" "SECRET_ACCESS_KEY"

# Brevo (optional). Without it, the API prints the reset link in the terminal.
dotnet user-secrets set "Brevo:SenderEmail" "SENDER_EMAIL"
dotnet user-secrets set "Brevo:ApiKey" "API_KEY"
```

### 2. Allow uploads from the browser

In the R2 bucket, open **Settings**, then **CORS Policy**, and add:

```json
[
  {
    "AllowedOrigins": ["http://localhost:5173"],
    "AllowedMethods": ["GET", "PUT"],
    "AllowedHeaders": ["Content-Type"]
  }
]
```

### 3. Create the tables and start the API

In the same folder:

```bash
dotnet tool restore
dotnet ef database update
dotnet run
```

http://localhost:5158/api/health should show `"database":"connected"`.

### 4. Start the frontend

In a second terminal, from `driveko/frontend`:

```bash
npm install
npm run dev
```

Open http://localhost:5173.

## API

File requests need an access token: `Authorization: Bearer <token>`.

| Request | What it does |
|---|---|
| `POST /api/auth/register` | Creates an account |
| `POST /api/auth/login` | Logs in |
| `POST /api/auth/refresh` | Gets a new access token |
| `POST /api/auth/logout` | Logs out |
| `POST /api/auth/forgot-password` | Emails a reset link |
| `POST /api/auth/reset-password` | Sets a new password |
| `GET /api/auth/me` | Shows the logged-in user (needs an access token) |
| `POST /api/files/upload-url` | Gets a temporary upload link |
| `POST /api/files` | Saves an uploaded file |
| `GET /api/files` | Lists the user's files |
| `GET /api/files/{id}/url` | Gets a link to view a file. Add `?download=true` to download it |
| `PATCH /api/files/{id}` | Renames a file |
| `DELETE /api/files/{id}` | Deletes a file |

## Project layout

```
driveko/
  backend/DriveClone.Api/   the API
    Auth/                   accounts, logins and password resets
    Files/                  file requests
    Models/, Data/          database tables
    Migrations/             database changes
  frontend/                 the React app
    src/pages/              one file per page
    src/api.ts              every call to the API
```
