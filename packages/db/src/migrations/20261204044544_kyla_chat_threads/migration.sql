CREATE TABLE "chat_message" (
	"id" text PRIMARY KEY,
	"thread_id" text NOT NULL,
	"workspace_id" text NOT NULL,
	"role" text NOT NULL,
	"parts" jsonb NOT NULL,
	"run_id" text,
	"status" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "chat_message_role_values" CHECK ("role" in ('user', 'assistant')),
	CONSTRAINT "chat_message_status_values" CHECK ("status" in ('streaming', 'complete', 'stopped', 'error'))
);
--> statement-breakpoint
CREATE TABLE "chat_thread" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "chat_message_thread_created_idx" ON "chat_message" ("thread_id","created_at");--> statement-breakpoint
CREATE INDEX "chat_thread_workspace_user_updated_idx" ON "chat_thread" ("workspace_id","user_id","updated_at");--> statement-breakpoint
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_thread_id_chat_thread_id_fkey" FOREIGN KEY ("thread_id") REFERENCES "chat_thread"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chat_message" ADD CONSTRAINT "chat_message_workspace_id_organization_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "chat_thread" ADD CONSTRAINT "chat_thread_workspace_id_organization_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE;
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
	"public"."chat_thread",
	"public"."chat_message"
TO "jobs";
