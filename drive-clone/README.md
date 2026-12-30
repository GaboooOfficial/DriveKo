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
3. Create the tables.

   ```
   dotnet tool restore
   dotnet ef database update
   ```
4. Start the API.

   ```
   dotnet run
   ```
5. Open http://localhost:5158/api/health. It should show `"database":"connected"`.

## Change the tables

Edit the classes in `Models` or the mapping in `Data/AppDbContext.cs`, then run:

```
dotnet ef migrations add DescribeTheChange
dotnet ef database update
```

New tables also need `ENABLE ROW LEVEL SECURITY` in their migration. See the `CreateTables` migration.
