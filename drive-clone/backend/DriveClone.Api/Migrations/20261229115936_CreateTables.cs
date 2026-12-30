using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace DriveClone.Api.Migrations
{
    /// <inheritdoc />
    public partial class CreateTables : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Users",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    First_Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Last_Name = table.Column<string>(type: "character varying(100)", maxLength: 100, nullable: false),
                    Email = table.Column<string>(type: "character varying(254)", maxLength: 254, nullable: false),
                    Password_Hash = table.Column<string>(type: "text", nullable: false),
                    Created_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Users", x => x.Id);
                });

            migrationBuilder.CreateTable(
                name: "Files",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OwnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    File_Name = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    Content_Type = table.Column<string>(type: "character varying(255)", maxLength: 255, nullable: false),
                    Object_Key = table.Column<string>(type: "character varying(1024)", maxLength: 1024, nullable: false),
                    Size_Bytes = table.Column<long>(type: "bigint", nullable: false),
                    Created_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()"),
                    Updated_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: false, defaultValueSql: "now()")
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Files", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Files_Users_OwnerId",
                        column: x => x.OwnerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "PasswordResetTokens",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OwnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    Token_Hash = table.Column<string>(type: "text", nullable: false),
                    Expires_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Used_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_PasswordResetTokens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_PasswordResetTokens_Users_OwnerId",
                        column: x => x.OwnerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "RefreshTokens",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "uuid", nullable: false),
                    OwnerId = table.Column<Guid>(type: "uuid", nullable: false),
                    Token_Hash = table.Column<string>(type: "text", nullable: false),
                    Expires_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: false),
                    Revoked_At = table.Column<DateTime>(type: "timestamp with time zone", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_RefreshTokens", x => x.Id);
                    table.ForeignKey(
                        name: "FK_RefreshTokens_Users_OwnerId",
                        column: x => x.OwnerId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_Files_Object_Key",
                table: "Files",
                column: "Object_Key",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Files_OwnerId",
                table: "Files",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetTokens_OwnerId",
                table: "PasswordResetTokens",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_PasswordResetTokens_Token_Hash",
                table: "PasswordResetTokens",
                column: "Token_Hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_OwnerId",
                table: "RefreshTokens",
                column: "OwnerId");

            migrationBuilder.CreateIndex(
                name: "IX_RefreshTokens_Token_Hash",
                table: "RefreshTokens",
                column: "Token_Hash",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_Users_Email",
                table: "Users",
                column: "Email",
                unique: true);

            // Supabase can expose tables through its own Data API. Row Level Security with
            // no policies blocks that route. Our API connects as the table owner, so it still works.
            migrationBuilder.Sql("""
                ALTER TABLE "Users" ENABLE ROW LEVEL SECURITY;
                ALTER TABLE "Files" ENABLE ROW LEVEL SECURITY;
                ALTER TABLE "RefreshTokens" ENABLE ROW LEVEL SECURITY;
                ALTER TABLE "PasswordResetTokens" ENABLE ROW LEVEL SECURITY;
                ALTER TABLE "__EFMigrationsHistory" ENABLE ROW LEVEL SECURITY;
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "Files");

            migrationBuilder.DropTable(
                name: "PasswordResetTokens");

            migrationBuilder.DropTable(
                name: "RefreshTokens");

            migrationBuilder.DropTable(
                name: "Users");
        }
    }
}
