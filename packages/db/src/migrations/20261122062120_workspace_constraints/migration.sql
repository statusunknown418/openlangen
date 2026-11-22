-- Better Auth's generated schema can't declare constraints, so its tables get them here.
ALTER TABLE "organization" ADD CONSTRAINT "organization_default_currency_format" CHECK ("default_currency" ~ '^[A-Z]{3}$');
--> statement-breakpoint
-- One membership per user and workspace, so can() always resolves a single member.
CREATE UNIQUE INDEX "member_organization_user_uidx" ON "member" ("organization_id", "user_id");
--> statement-breakpoint
-- One custom role per name and workspace, so can() and update-role always act on the same row.
CREATE UNIQUE INDEX "organization_role_organization_role_uidx" ON "organization_role" ("organization_id", "role");
