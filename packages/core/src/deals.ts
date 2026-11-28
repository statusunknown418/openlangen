import { auditRow, deal, pipeline, stage } from "@openlangen/db/schema/app";
import { newId } from "@openlangen/id";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { can } from "./can";
import { auditActor, checkId } from "./helpers";
import { type Actor, InvalidInputError, NotFoundError, type Transaction } from "./types";

async function findStage(tx: Transaction, workspaceId: string, stageId: string) {
	const [found] = await tx
		.select({ pipelineId: stage.pipelineId })
		.from(stage)
		.where(and(eq(stage.workspaceId, workspaceId), eq(stage.id, stageId)));
	if (!found) {
		throw new NotFoundError("stage");
	}
	return found;
}

export async function moveDealToStage(
	tx: Transaction,
	actor: Actor,
	{
		workspaceId,
		dealId,
		stageId,
	}: {
		workspaceId: string;
		dealId: string;
		stageId: string;
	}
) {
	checkId("organization", workspaceId, "workspaceId");
	checkId("deal", dealId, "dealId");
	checkId("stage", stageId, "stageId");
	const member = await can(tx, actor, { deal: ["update"] }, workspaceId);
	const match = and(eq(deal.id, dealId), eq(deal.workspaceId, workspaceId));
	const [current] = await tx.select().from(deal).where(match).for("update");
	if (!current) {
		throw new NotFoundError("deal");
	}
	const target = await findStage(tx, workspaceId, stageId);
	if (target.pipelineId !== current.pipelineId) {
		throw new InvalidInputError("stageId", "stage is not in the deal's pipeline");
	}
	if (current.stageId === stageId) {
		return { deal: current };
	}
	const [updated] = await tx.update(deal).set({ stageId, updatedAt: sql`clock_timestamp()` }).where(match).returning();
	if (!updated) {
		throw new NotFoundError("deal");
	}
	await tx.insert(auditRow).values({
		id: newId("auditRow"),
		workspaceId,
		action: "deal.stage_changed",
		recordId: dealId,
		changes: { stageId: { from: current.stageId, to: stageId } },
		actorKind: actor.kind,
		...auditActor(actor, member),
	});
	return { deal: updated };
}

export async function getPipeline(tx: Transaction, actor: Actor, { workspaceId }: { workspaceId: string }) {
	checkId("organization", workspaceId, "workspaceId");
	await can(tx, actor, { deal: ["read"] }, workspaceId);
	const [found] = await tx
		.select()
		.from(pipeline)
		.where(eq(pipeline.workspaceId, workspaceId))
		.orderBy(asc(pipeline.createdAt), asc(pipeline.id))
		.limit(1);
	if (!found) {
		throw new NotFoundError("pipeline");
	}
	const stages = await tx
		.select()
		.from(stage)
		.where(and(eq(stage.workspaceId, workspaceId), eq(stage.pipelineId, found.id)))
		.orderBy(asc(stage.position), asc(stage.id));
	return { pipeline: { ...found, stages } };
}

export async function listDeals(
	tx: Transaction,
	actor: Actor,
	{ workspaceId, stageId }: { workspaceId: string; stageId?: string }
) {
	checkId("organization", workspaceId, "workspaceId");
	if (stageId !== undefined) {
		checkId("stage", stageId, "stageId");
	}
	await can(tx, actor, { deal: ["read"] }, workspaceId);
	if (stageId !== undefined) {
		await findStage(tx, workspaceId, stageId);
	}
	const deals = await tx
		.select()
		.from(deal)
		.where(and(eq(deal.workspaceId, workspaceId), stageId === undefined ? undefined : eq(deal.stageId, stageId)))
		.orderBy(desc(deal.updatedAt), asc(deal.id));
	return { deals };
}
