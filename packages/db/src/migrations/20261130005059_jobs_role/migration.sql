-- Server-wide role for background workers (spec #7). Passwords live outside migrations.
DO $$
BEGIN
	CREATE ROLE "jobs" LOGIN CONNECTION LIMIT 10 NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
EXCEPTION
	WHEN duplicate_object OR unique_violation THEN
		NULL;
END
$$;
--> statement-breakpoint
GRANT USAGE ON SCHEMA "public" TO "jobs";
--> statement-breakpoint
-- Column-level SELECT on the Better Auth columns that can() reads (ADR 0013).
GRANT SELECT ("id", "organization_id", "user_id", "role") ON TABLE "public"."member" TO "jobs";
--> statement-breakpoint
GRANT SELECT ("organization_id", "role", "permission") ON TABLE "public"."organization_role" TO "jobs";
--> statement-breakpoint
-- Explicit read/write grants on existing app tables (no default privileges, no schema-wide grants).
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
	"public"."pipeline",
	"public"."stage",
	"public"."deal",
	"public"."label_override",
	"public"."audit_row"
TO "jobs";
