CREATE TABLE "audit_row" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"action" text NOT NULL,
	"record_id" text NOT NULL,
	"changes" jsonb NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_id" text NOT NULL,
	"on_behalf_of_member_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "audit_row_actor_kind_values" CHECK ("actor_kind" in ('member', 'kyla', 'mcp_client', 'api_key', 'job'))
);
--> statement-breakpoint
CREATE TABLE "deal" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"pipeline_id" text NOT NULL,
	"stage_id" text NOT NULL,
	"name" text NOT NULL,
	"amount" bigint NOT NULL,
	"currency" text NOT NULL,
	"result" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deal_safe_amount" CHECK ("amount" between -9007199254740991 and 9007199254740991),
	CONSTRAINT "deal_currency_format" CHECK ("currency" ~ '^[A-Z]{3}$'),
	CONSTRAINT "deal_result_values" CHECK ("result" in ('won', 'lost'))
);
--> statement-breakpoint
CREATE TABLE "pipeline" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stage" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"pipeline_id" text NOT NULL,
	"name" text NOT NULL,
	"position" integer NOT NULL,
	"is_meeting_stage" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace" (
	"id" text PRIMARY KEY,
	"name" text NOT NULL,
	"slug" text NOT NULL UNIQUE,
	"logo" text,
	"default_currency" text DEFAULT 'USD' NOT NULL,
	CONSTRAINT "workspace_currency_format" CHECK ("default_currency" ~ '^[A-Z]{3}$')
);
--> statement-breakpoint
CREATE TABLE "workspace_member" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"role" text NOT NULL,
	"display_name" text NOT NULL,
	"image" text,
	"email" text NOT NULL,
	"username" text
);
--> statement-breakpoint
CREATE TABLE "workspace_role" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"role" text NOT NULL,
	"permission" jsonb NOT NULL
);
--> statement-breakpoint
CREATE INDEX "audit_row_workspace_record_created_idx" ON "audit_row" ("workspace_id","record_id","created_at");--> statement-breakpoint
CREATE INDEX "deal_workspace_stage_idx" ON "deal" ("workspace_id","stage_id");--> statement-breakpoint
CREATE INDEX "deal_pipeline_idx" ON "deal" ("pipeline_id");--> statement-breakpoint
CREATE INDEX "pipeline_workspace_idx" ON "pipeline" ("workspace_id");--> statement-breakpoint
CREATE INDEX "stage_pipeline_position_idx" ON "stage" ("pipeline_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "stage_one_meeting_idx" ON "stage" ("pipeline_id") WHERE "is_meeting_stage";--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_member_workspace_user_idx" ON "workspace_member" ("workspace_id","user_id");--> statement-breakpoint
CREATE INDEX "workspace_member_user_idx" ON "workspace_member" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_role_workspace_role_idx" ON "workspace_role" ("workspace_id","role");--> statement-breakpoint
ALTER TABLE "audit_row" ADD CONSTRAINT "audit_row_workspace_id_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "deal" ADD CONSTRAINT "deal_workspace_id_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "deal" ADD CONSTRAINT "deal_pipeline_id_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipeline"("id");--> statement-breakpoint
ALTER TABLE "deal" ADD CONSTRAINT "deal_stage_id_stage_id_fkey" FOREIGN KEY ("stage_id") REFERENCES "stage"("id") ON DELETE RESTRICT;--> statement-breakpoint
ALTER TABLE "pipeline" ADD CONSTRAINT "pipeline_workspace_id_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stage" ADD CONSTRAINT "stage_workspace_id_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "stage" ADD CONSTRAINT "stage_pipeline_id_pipeline_id_fkey" FOREIGN KEY ("pipeline_id") REFERENCES "pipeline"("id");--> statement-breakpoint
ALTER TABLE "workspace_member" ADD CONSTRAINT "workspace_member_workspace_id_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "workspace_role" ADD CONSTRAINT "workspace_role_workspace_id_workspace_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;