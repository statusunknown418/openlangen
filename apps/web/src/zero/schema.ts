import {
	boolean,
	createBuilder,
	createSchema,
	enumeration,
	number,
	relationships,
	string,
	table,
} from "@rocicorp/zero";

/**
 * Hand-written Zero schema matching the `zero_app` publication.
 *
 * Fallback from `drizzle-zero@1.0.0-beta.1`, which crashes on `drizzle-orm@1.0.0-rc.5`
 * because `getColumnTable(column)` returns `undefined` for Drizzle RC `defineRelations`
 * join-column wrappers inside `normalizeBetaRelation`. Drift against `@openlangen/db`
 * is guarded by `apps/web/test/zero-schema.test.ts`.
 */

const organization = table("organization")
	.columns({
		id: string(),
		name: string(),
		slug: string(),
		logo: string().optional(),
		defaultCurrency: string().from("default_currency"),
	})
	.primaryKey("id");

const member = table("member")
	.columns({
		id: string(),
		organizationId: string().from("organization_id"),
		userId: string().from("user_id"),
		role: string(),
	})
	.primaryKey("id");

const pipeline = table("pipeline")
	.columns({
		id: string(),
		workspaceId: string().from("workspace_id"),
		name: string(),
		createdAt: number().from("created_at"),
		updatedAt: number().from("updated_at"),
	})
	.primaryKey("id");

const stage = table("stage")
	.columns({
		id: string(),
		workspaceId: string().from("workspace_id"),
		pipelineId: string().from("pipeline_id"),
		name: string(),
		position: string(),
		isMeetingStage: boolean().from("is_meeting_stage"),
	})
	.primaryKey("id");

const deal = table("deal")
	.columns({
		id: string(),
		workspaceId: string().from("workspace_id"),
		pipelineId: string().from("pipeline_id"),
		stageId: string().from("stage_id"),
		name: string(),
		position: string(),
		amount: number(),
		currency: string(),
		result: enumeration<"won" | "lost">().optional(),
		createdAt: number().from("created_at"),
		updatedAt: number().from("updated_at"),
	})
	.primaryKey("id");

const labelOverride = table("labelOverride")
	.from("label_override")
	.columns({
		id: string(),
		workspaceId: string().from("workspace_id"),
		moduleKey: string().from("module_key"),
		label: string(),
		createdAt: number().from("created_at"),
		updatedAt: number().from("updated_at"),
	})
	.primaryKey("id");

const creditBalance = table("creditBalance")
	.from("credit_balance")
	.columns({
		workspaceId: string().from("workspace_id"),
		balance: number(),
		updatedAt: number().from("updated_at"),
	})
	.primaryKey("workspaceId");

const organizationRelationships = relationships(organization, ({ many }) => ({
	members: many({
		sourceField: ["id"],
		destField: ["organizationId"],
		destSchema: member,
	}),
}));

const memberRelationships = relationships(member, ({ one }) => ({
	organization: one({
		sourceField: ["organizationId"],
		destField: ["id"],
		destSchema: organization,
	}),
}));

const pipelineRelationships = relationships(pipeline, ({ one, many }) => ({
	workspace: one({
		sourceField: ["workspaceId"],
		destField: ["id"],
		destSchema: organization,
	}),
	stages: many({
		sourceField: ["id"],
		destField: ["pipelineId"],
		destSchema: stage,
	}),
	deals: many({
		sourceField: ["id"],
		destField: ["pipelineId"],
		destSchema: deal,
	}),
}));

const stageRelationships = relationships(stage, ({ one, many }) => ({
	workspace: one({
		sourceField: ["workspaceId"],
		destField: ["id"],
		destSchema: organization,
	}),
	pipeline: one({
		sourceField: ["pipelineId"],
		destField: ["id"],
		destSchema: pipeline,
	}),
	deals: many({
		sourceField: ["id"],
		destField: ["stageId"],
		destSchema: deal,
	}),
}));

const dealRelationships = relationships(deal, ({ one }) => ({
	workspace: one({
		sourceField: ["workspaceId"],
		destField: ["id"],
		destSchema: organization,
	}),
	pipeline: one({
		sourceField: ["pipelineId"],
		destField: ["id"],
		destSchema: pipeline,
	}),
	stage: one({
		sourceField: ["stageId"],
		destField: ["id"],
		destSchema: stage,
	}),
}));

const labelOverrideRelationships = relationships(labelOverride, ({ one }) => ({
	workspace: one({
		sourceField: ["workspaceId"],
		destField: ["id"],
		destSchema: organization,
	}),
}));

const creditBalanceRelationships = relationships(creditBalance, ({ one }) => ({
	workspace: one({
		sourceField: ["workspaceId"],
		destField: ["id"],
		destSchema: organization,
	}),
}));

export const schema = createSchema({
	tables: [organization, member, pipeline, stage, deal, labelOverride, creditBalance],
	relationships: [
		organizationRelationships,
		memberRelationships,
		pipelineRelationships,
		stageRelationships,
		dealRelationships,
		labelOverrideRelationships,
		creditBalanceRelationships,
	],
	enableLegacyQueries: false,
	enableLegacyMutators: false,
});

export type Schema = typeof schema;

export interface ZeroContext {
	userId: string;
}

export const zql = createBuilder(schema);

declare module "@rocicorp/zero" {
	interface DefaultTypes {
		context: ZeroContext;
		schema: Schema;
	}
}
