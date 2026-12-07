import { newId } from "@openlangen/id";
import { sql } from "drizzle-orm";
import {
	bigint,
	boolean,
	check,
	index,
	integer,
	jsonb,
	pgTable,
	text,
	timestamp,
	uniqueIndex,
} from "drizzle-orm/pg-core";
import { organization } from "./auth";

const workspaceId = () =>
	text("workspace_id")
		.notNull()
		.references(() => organization.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const pipeline = pgTable(
	"pipeline",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("pipeline")),
		workspaceId: workspaceId(),
		name: text("name").notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [index("pipeline_workspace_idx").on(t.workspaceId)]
);

export const stage = pgTable(
	"stage",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("stage")),
		workspaceId: workspaceId(),
		pipelineId: text("pipeline_id")
			.notNull()
			.references(() => pipeline.id),
		name: text("name").notNull(),
		// COLLATE "C" is set in the migration; Drizzle pg-core does not declare column collations.
		position: text("position").notNull(),
		isMeetingStage: boolean("is_meeting_stage").notNull().default(false),
	},
	(t) => [
		index("stage_pipeline_position_idx").on(t.pipelineId, sql`${t.position} COLLATE "C"`),
		uniqueIndex("stage_one_meeting_idx").on(t.pipelineId).where(sql`${t.isMeetingStage}`),
	]
);

export const deal = pgTable(
	"deal",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("deal")),
		workspaceId: workspaceId(),
		pipelineId: text("pipeline_id")
			.notNull()
			.references(() => pipeline.id),
		stageId: text("stage_id")
			.notNull()
			.references(() => stage.id, { onDelete: "restrict" }),
		name: text("name").notNull(),
		// COLLATE "C" is set in the migration; Drizzle pg-core does not declare column collations.
		position: text("position").notNull(),
		amount: bigint("amount", { mode: "number" }).notNull(),
		currency: text("currency").notNull(),
		result: text("result", { enum: ["won", "lost"] }),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		check("deal_safe_amount", sql`${t.amount} between -9007199254740991 and 9007199254740991`),
		check("deal_currency_format", sql`${t.currency} ~ '^[A-Z]{3}$'`),
		check("deal_result_values", sql`${t.result} in ('won', 'lost')`),
		index("deal_workspace_stage_position_idx").on(t.workspaceId, t.stageId, sql`${t.position} COLLATE "C"`),
		index("deal_pipeline_idx").on(t.pipelineId),
	]
);

export const labelOverride = pgTable(
	"label_override",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("labelOverride")),
		workspaceId: workspaceId(),
		moduleKey: text("module_key").notNull(),
		label: text("label").notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [uniqueIndex("label_override_workspace_module_uidx").on(t.workspaceId, t.moduleKey)]
);

export const auditRow = pgTable(
	"audit_row",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("auditRow")),
		workspaceId: workspaceId(),
		action: text("action").notNull(),
		recordId: text("record_id").notNull(),
		changes: jsonb("changes").$type<Record<string, { from: unknown; to: unknown }>>().notNull(),
		actorKind: text("actor_kind", { enum: ["member", "kyla", "mcp_client", "api_key", "job"] }).notNull(),
		actorId: text("actor_id").notNull(),
		onBehalfOfMemberId: text("on_behalf_of_member_id"),
		createdAt: createdAt(),
	},
	(t) => [
		check("audit_row_actor_kind_values", sql`${t.actorKind} in ('member', 'kyla', 'mcp_client', 'api_key', 'job')`),
		index("audit_row_workspace_record_created_idx").on(t.workspaceId, t.recordId, t.createdAt),
	]
);

export type ChatMessagePart = { type: "text"; content: string } | ({ type: string } & Record<string, unknown>);

export const chatThread = pgTable(
	"chat_thread",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("chatThread")),
		workspaceId: workspaceId(),
		// Member's user ID, intentionally without a foreign key to Better Auth's user table.
		userId: text("user_id").notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [index("chat_thread_workspace_user_updated_idx").on(t.workspaceId, t.userId, t.updatedAt)]
);

export const chatMessage = pgTable(
	"chat_message",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("chatMessage")),
		threadId: text("thread_id")
			.notNull()
			.references(() => chatThread.id, { onDelete: "cascade" }),
		workspaceId: workspaceId(),
		role: text("role", { enum: ["user", "assistant"] }).notNull(),
		parts: jsonb("parts").$type<ChatMessagePart[]>().notNull(),
		runId: text("run_id"),
		status: text("status", { enum: ["streaming", "complete", "stopped", "error"] }).notNull(),
		createdAt: createdAt(),
		updatedAt: updatedAt(),
	},
	(t) => [
		check("chat_message_role_values", sql`${t.role} in ('user', 'assistant')`),
		check("chat_message_status_values", sql`${t.status} in ('streaming', 'complete', 'stopped', 'error')`),
		index("chat_message_thread_created_idx").on(t.threadId, t.createdAt),
	]
);

export const usageRow = pgTable(
	"usage_row",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("usageRow")),
		workspaceId: workspaceId(),
		actorKind: text("actor_kind", { enum: ["member", "kyla", "mcp_client", "api_key", "job"] }).notNull(),
		actorId: text("actor_id").notNull(),
		onBehalfOfMemberId: text("on_behalf_of_member_id"),
		provider: text("provider").notNull(),
		model: text("model").notNull(),
		inputTokens: integer("input_tokens").notNull(),
		outputTokens: integer("output_tokens").notNull(),
		cacheReadTokens: integer("cache_read_tokens").notNull(),
		cacheWriteTokens: integer("cache_write_tokens").notNull(),
		inputPrice: bigint("input_price", { mode: "number" }).notNull(),
		outputPrice: bigint("output_price", { mode: "number" }).notNull(),
		cacheReadPrice: bigint("cache_read_price", { mode: "number" }).notNull(),
		cacheWritePrice: bigint("cache_write_price", { mode: "number" }).notNull(),
		cost: bigint("cost", { mode: "number" }).notNull(),
		usageReported: boolean("usage_reported").notNull(),
		keySource: text("key_source", { enum: ["platform", "workspace"] }).notNull(),
		runId: text("run_id"),
		threadId: text("thread_id"),
		iteration: integer("iteration").notNull(),
		createdAt: createdAt(),
	},
	(t) => [
		check("usage_row_actor_kind_values", sql`${t.actorKind} in ('member', 'kyla', 'mcp_client', 'api_key', 'job')`),
		check("usage_row_key_source_values", sql`${t.keySource} in ('platform', 'workspace')`),
		check(
			"usage_row_non_negative_counts",
			sql`${t.inputTokens} >= 0 and ${t.outputTokens} >= 0 and ${t.cacheReadTokens} >= 0 and ${t.cacheWriteTokens} >= 0 and ${t.iteration} >= 0`
		),
		check(
			"usage_row_non_negative_prices_and_cost",
			sql`${t.inputPrice} >= 0 and ${t.outputPrice} >= 0 and ${t.cacheReadPrice} >= 0 and ${t.cacheWritePrice} >= 0 and ${t.cost} >= 0`
		),
		index("usage_row_workspace_created_idx").on(t.workspaceId, t.createdAt),
	]
);

export const creditLedgerEntry = pgTable(
	"credit_ledger_entry",
	{
		id: text("id")
			.primaryKey()
			.$defaultFn(() => newId("creditLedgerEntry")),
		workspaceId: workspaceId(),
		kind: text("kind", { enum: ["included_grant", "usage_debit"] }).notNull(),
		amount: bigint("amount", { mode: "number" }).notNull(),
		usageRowId: text("usage_row_id").references(() => usageRow.id, { onDelete: "cascade" }),
		balanceAfter: bigint("balance_after", { mode: "number" }).notNull(),
		createdAt: createdAt(),
	},
	(t) => [
		check("credit_ledger_entry_kind_values", sql`${t.kind} in ('included_grant', 'usage_debit')`),
		check("credit_ledger_entry_safe_amount", sql`${t.amount} between -9007199254740991 and 9007199254740991`),
		check(
			"credit_ledger_entry_safe_balance_after",
			sql`${t.balanceAfter} between -9007199254740991 and 9007199254740991`
		),
		check(
			"credit_ledger_entry_kind_sign",
			sql`(${t.kind} = 'included_grant' and ${t.amount} > 0 and ${t.usageRowId} is null) or (${t.kind} = 'usage_debit' and ${t.amount} < 0 and ${t.usageRowId} is not null)`
		),
		uniqueIndex("credit_ledger_entry_usage_row_uidx").on(t.usageRowId),
		index("credit_ledger_entry_workspace_created_idx").on(t.workspaceId, t.createdAt),
	]
);

export const creditBalance = pgTable(
	"credit_balance",
	{
		workspaceId: text("workspace_id")
			.primaryKey()
			.references(() => organization.id, { onDelete: "cascade" }),
		balance: bigint("balance", { mode: "number" }).notNull(),
		updatedAt: updatedAt(),
	},
	(t) => [check("credit_balance_safe_balance", sql`${t.balance} between -9007199254740991 and 9007199254740991`)]
);
