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

export const workspace = pgTable(
	"workspace",
	{
		id: text("id").primaryKey(),
		name: text("name").notNull(),
		slug: text("slug").notNull().unique(),
		logo: text("logo"),
		defaultCurrency: text("default_currency").notNull().default("USD"),
	},
	(t) => [check("workspace_currency_format", sql`${t.defaultCurrency} ~ '^[A-Z]{3}$'`)]
);

const workspaceId = () =>
	text("workspace_id")
		.notNull()
		.references(() => workspace.id, { onDelete: "cascade" });
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const workspaceMember = pgTable(
	"workspace_member",
	{
		id: text("id").primaryKey(),
		workspaceId: workspaceId(),
		userId: text("user_id").notNull(),
		role: text("role").notNull(),
		displayName: text("display_name").notNull(),
		image: text("image"),
		email: text("email").notNull(),
		username: text("username"),
	},
	(t) => [
		uniqueIndex("workspace_member_workspace_user_idx").on(t.workspaceId, t.userId),
		index("workspace_member_user_idx").on(t.userId),
	]
);

export const workspaceRole = pgTable(
	"workspace_role",
	{
		id: text("id").primaryKey(),
		workspaceId: workspaceId(),
		role: text("role").notNull(),
		permission: jsonb("permission").$type<Record<string, string[]>>().notNull(),
	},
	(t) => [uniqueIndex("workspace_role_workspace_role_idx").on(t.workspaceId, t.role)]
);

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
		position: integer("position").notNull(),
		isMeetingStage: boolean("is_meeting_stage").notNull().default(false),
	},
	(t) => [
		index("stage_pipeline_position_idx").on(t.pipelineId, t.position),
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
		index("deal_workspace_stage_idx").on(t.workspaceId, t.stageId),
		index("deal_pipeline_idx").on(t.pipelineId),
	]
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
