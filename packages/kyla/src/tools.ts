import { type Actor, getPipeline, listDeals, moveDealToStage, renameModule } from "@openlangen/core";
import type { Database } from "@openlangen/db";
import { stage } from "@openlangen/db/schema/app";
import { newId } from "@openlangen/id";
import { toolDefinition } from "@tanstack/ai";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { withToolErrors } from "./errors";

export const MAX_FIND_DEALS_RESULTS = 20;

export interface KylaToolContext {
	actor: Actor;
	db: Database;
	workspaceId: string;
}

const toolErrorOutputSchema = z.object({
	ok: z.literal(false),
	error: z.string(),
});

const toolResultMetadataSchema = z.object({
	coreMs: z.number(),
});

async function timeCoreCall<T>(
	fn: () => Promise<T>,
	setResultMetadata?: (value: { coreMs?: number }) => void
): Promise<T> {
	const started = performance.now();
	try {
		return await fn();
	} finally {
		setResultMetadata?.({ coreMs: Math.round(performance.now() - started) });
	}
}

const findDealsDef = toolDefinition({
	name: "find_deals",
	description:
		"Find deals in the workspace pipeline, optionally filtering by case-insensitive deal name or stage ID. Returns up to 20 deals along with the pipeline stages.",
	inputSchema: z.object({
		query: z.string().optional().describe("Optional case-insensitive text to match against deal names."),
		stageId: z.string().optional().describe("Optional stage ID to filter deals to one stage."),
	}),
	outputSchema: z.discriminatedUnion("ok", [
		z.object({
			ok: z.literal(true),
			deals: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
					amount: z.number(),
					currency: z.string(),
					stageId: z.string(),
					stageName: z.string(),
				})
			),
			stages: z.array(
				z.object({
					id: z.string(),
					name: z.string(),
				})
			),
		}),
		toolErrorOutputSchema,
	]),
	resultMetadataSchema: toolResultMetadataSchema,
});

interface FoundDealSummary {
	amount: number;
	currency: string;
	id: string;
	name: string;
	stageId: string;
	stageName: string;
}

function selectMatchingDeals(
	rawDeals: readonly {
		amount: number;
		currency: string;
		id: string;
		name: string;
		pipelineId: string;
		stageId: string;
	}[],
	pipelineId: string,
	stageNameById: ReadonlyMap<string, string>,
	query: string | undefined
): FoundDealSummary[] {
	const normalizedQuery = query?.trim().toLowerCase() ?? "";
	const matched: FoundDealSummary[] = [];
	for (const d of rawDeals) {
		if (d.pipelineId !== pipelineId) {
			continue;
		}
		if (normalizedQuery.length > 0 && !d.name.toLowerCase().includes(normalizedQuery)) {
			continue;
		}
		matched.push({
			id: d.id,
			name: d.name,
			amount: d.amount,
			currency: d.currency,
			stageId: d.stageId,
			stageName: stageNameById.get(d.stageId) ?? "",
		});
		if (matched.length >= MAX_FIND_DEALS_RESULTS) {
			break;
		}
	}
	return matched;
}

export const findDealsTool = findDealsDef.server<KylaToolContext>(async (args, execContext) => {
	const { actor, db, workspaceId } = execContext.context;
	return await withToolErrors(() =>
		db.transaction(async (tx) => {
			const { pipeline, deals: rawDeals } = await timeCoreCall(async () => {
				const pipelineResult = await getPipeline(tx, actor, { workspaceId });
				const dealsResult = await listDeals(tx, actor, { workspaceId, stageId: args.stageId });
				return { pipeline: pipelineResult.pipeline, deals: dealsResult.deals };
			}, execContext.setResultMetadata);

			const stageNameById = new Map<string, string>(pipeline.stages.map((s) => [s.id, s.name]));
			return {
				deals: selectMatchingDeals(rawDeals, pipeline.id, stageNameById, args.query),
				stages: pipeline.stages.map((s) => ({ id: s.id, name: s.name })),
			};
		})
	);
});

const moveDealToStageDef = toolDefinition({
	name: "move_deal_to_stage",
	description: "Move a deal to another stage in its pipeline.",
	inputSchema: z.object({
		dealId: z.string().describe("The ID of the deal to move."),
		stageId: z.string().describe("The ID of the destination stage."),
	}),
	outputSchema: z.discriminatedUnion("ok", [
		z.object({
			ok: z.literal(true),
			dealId: z.string(),
			dealName: z.string(),
			fromStageId: z.string(),
			fromStageName: z.string(),
			toStageId: z.string(),
			toStageName: z.string(),
		}),
		toolErrorOutputSchema,
	]),
	resultMetadataSchema: toolResultMetadataSchema,
});

export const moveDealToStageTool = moveDealToStageDef.server<KylaToolContext>(async (args, execContext) => {
	const { actor, db, workspaceId } = execContext.context;
	return await withToolErrors(() =>
		db.transaction(async (tx) => {
			const { deal: updated, previousStageId } = await timeCoreCall(
				() => moveDealToStage(tx, actor, { workspaceId, dealId: args.dealId, stageId: args.stageId }),
				execContext.setResultMetadata
			);

			const stageIds = previousStageId === updated.stageId ? [updated.stageId] : [previousStageId, updated.stageId];
			const stageRows = await tx
				.select({ id: stage.id, name: stage.name })
				.from(stage)
				.where(and(eq(stage.workspaceId, workspaceId), inArray(stage.id, stageIds)));

			const stageNameById = new Map<string, string>(stageRows.map((row) => [row.id, row.name]));

			return {
				dealId: updated.id,
				dealName: updated.name,
				fromStageId: previousStageId,
				fromStageName: stageNameById.get(previousStageId) ?? "",
				toStageId: updated.stageId,
				toStageName: stageNameById.get(updated.stageId) ?? "",
			};
		})
	);
});

const renameModuleDef = toolDefinition({
	name: "rename_module",
	description: "Rename a sidebar module for this workspace (admins only).",
	inputSchema: z.object({
		moduleKey: z.string().describe('The module key to rename (currently "deals").'),
		label: z.string().describe("The new display label for the module (1 to 40 characters)."),
	}),
	outputSchema: z.discriminatedUnion("ok", [
		z.object({
			ok: z.literal(true),
			moduleKey: z.string(),
			previousLabel: z.string(),
			newLabel: z.string(),
		}),
		toolErrorOutputSchema,
	]),
	resultMetadataSchema: toolResultMetadataSchema,
});

export const renameModuleTool = renameModuleDef.server<KylaToolContext>(async (args, execContext) => {
	const { actor, db, workspaceId } = execContext.context;
	return await withToolErrors(() =>
		db.transaction(async (tx) => {
			const { labelOverride: saved, previousLabel } = await timeCoreCall(
				() =>
					renameModule(tx, actor, {
						workspaceId,
						moduleKey: args.moduleKey,
						label: args.label,
						id: newId("labelOverride"),
					}),
				execContext.setResultMetadata
			);

			return {
				moduleKey: args.moduleKey,
				previousLabel,
				newLabel: saved?.label ?? args.label.trim(),
			};
		})
	);
});

/**
 * Record-scoped tools served unchanged over MCP (#10) and included in Kyla's chat catalog.
 * Settings tools (such as `rename_module`) are strictly excluded.
 */
export const recordTools = [findDealsTool, moveDealToStageTool] as const;

/**
 * Kyla's full interactive chat tool catalog (record tools + settings tools).
 */
export const kylaTools = [...recordTools, renameModuleTool] as const;
