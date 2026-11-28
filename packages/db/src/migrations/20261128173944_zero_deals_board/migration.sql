CREATE TABLE "label_override" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"module_key" text NOT NULL,
	"label" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "jwks" (
	"id" text PRIMARY KEY,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"expires_at" timestamp,
	"alg" text,
	"crv" text
);
--> statement-breakpoint
CREATE UNIQUE INDEX "label_override_workspace_module_uidx" ON "label_override" ("workspace_id","module_key");--> statement-breakpoint
ALTER TABLE "label_override" ADD CONSTRAINT "label_override_workspace_id_organization_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE;