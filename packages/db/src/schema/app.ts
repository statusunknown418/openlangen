import { newId } from "@openlangen/id";
import { sql } from "drizzle-orm";
import { bigint, boolean, check, index, jsonb, pgTable, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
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
