CREATE TABLE "credit_balance" (
	"workspace_id" text PRIMARY KEY,
	"balance" bigint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_balance_safe_balance" CHECK ("balance" between -9007199254740991 and 9007199254740991)
);
--> statement-breakpoint
CREATE TABLE "credit_ledger_entry" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	"usage_row_id" text,
	"balance_after" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "credit_ledger_entry_kind_values" CHECK ("kind" in ('included_grant', 'usage_debit')),
	CONSTRAINT "credit_ledger_entry_safe_amount" CHECK ("amount" between -9007199254740991 and 9007199254740991),
	CONSTRAINT "credit_ledger_entry_safe_balance_after" CHECK ("balance_after" between -9007199254740991 and 9007199254740991),
	CONSTRAINT "credit_ledger_entry_kind_sign" CHECK (("kind" = 'included_grant' and "amount" > 0 and "usage_row_id" is null) or ("kind" = 'usage_debit' and "amount" < 0 and "usage_row_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "usage_row" (
	"id" text PRIMARY KEY,
	"workspace_id" text NOT NULL,
	"actor_kind" text NOT NULL,
	"actor_id" text NOT NULL,
	"on_behalf_of_member_id" text,
	"provider" text NOT NULL,
	"model" text NOT NULL,
	"input_tokens" integer NOT NULL,
	"output_tokens" integer NOT NULL,
	"cache_read_tokens" integer NOT NULL,
	"cache_write_tokens" integer NOT NULL,
	"input_price" bigint NOT NULL,
	"output_price" bigint NOT NULL,
	"cache_read_price" bigint NOT NULL,
	"cache_write_price" bigint NOT NULL,
	"cost" bigint NOT NULL,
	"usage_reported" boolean NOT NULL,
	"key_source" text NOT NULL,
	"run_id" text,
	"thread_id" text,
	"iteration" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "usage_row_actor_kind_values" CHECK ("actor_kind" in ('member', 'kyla', 'mcp_client', 'api_key', 'job')),
	CONSTRAINT "usage_row_key_source_values" CHECK ("key_source" in ('platform', 'workspace')),
	CONSTRAINT "usage_row_non_negative_counts" CHECK ("input_tokens" >= 0 and "output_tokens" >= 0 and "cache_read_tokens" >= 0 and "cache_write_tokens" >= 0 and "iteration" >= 0),
	CONSTRAINT "usage_row_non_negative_prices_and_cost" CHECK ("input_price" >= 0 and "output_price" >= 0 and "cache_read_price" >= 0 and "cache_write_price" >= 0 and "cost" >= 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "credit_ledger_entry_usage_row_uidx" ON "credit_ledger_entry" ("usage_row_id");--> statement-breakpoint
CREATE INDEX "credit_ledger_entry_workspace_created_idx" ON "credit_ledger_entry" ("workspace_id","created_at");--> statement-breakpoint
CREATE INDEX "usage_row_workspace_created_idx" ON "usage_row" ("workspace_id","created_at");--> statement-breakpoint
ALTER TABLE "credit_balance" ADD CONSTRAINT "credit_balance_workspace_id_organization_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "credit_ledger_entry" ADD CONSTRAINT "credit_ledger_entry_workspace_id_organization_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "credit_ledger_entry" ADD CONSTRAINT "credit_ledger_entry_usage_row_id_usage_row_id_fkey" FOREIGN KEY ("usage_row_id") REFERENCES "usage_row"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "usage_row" ADD CONSTRAINT "usage_row_workspace_id_organization_id_fkey" FOREIGN KEY ("workspace_id") REFERENCES "organization"("id") ON DELETE CASCADE;
--> statement-breakpoint
ALTER PUBLICATION zero_app ADD TABLE "credit_balance";
--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
	"public"."usage_row",
	"public"."credit_ledger_entry",
	"public"."credit_balance"
TO "jobs";
