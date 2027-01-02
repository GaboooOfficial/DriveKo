# Builds DriveKo into one package: the API, which also serves the React app.

# 1. Build the React app.
FROM node:24-slim AS frontend
WORKDIR /src
COPY driveko/frontend/package.json driveko/frontend/package-lock.json ./
RUN npm ci
COPY driveko/frontend/ ./
RUN npm run build

# 2. Build the API.
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
WORKDIR /src
COPY driveko/backend/DriveClone.Api/DriveClone.Api.csproj ./
RUN dotnet restore
COPY driveko/backend/DriveClone.Api/ ./
RUN dotnet publish --no-restore -c Release -o /app

# 3. Put both together. Only this part runs on the server.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=backend /app ./
COPY --from=frontend /src/dist ./wwwroot
# Render sends visitors to port 10000.
ENV ASPNETCORE_HTTP_PORTS=10000
EXPOSE 10000
USER $APP_UID
ENTRYPOINT ["dotnet", "DriveClone.Api.dll"]
