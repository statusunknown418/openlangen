import { seedWorkspace } from "@openlangen/core";
import { auditRow, deal, pipeline, stage } from "@openlangen/db/schema/app";
import { organization } from "@openlangen/db/schema/auth";
import { isId } from "@openlangen/id";
import { asc, eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { createSignedInUser, createTestWorkspace, getTestDb } from "../src";

async function readSeed(workspaceId: string) {
	const db = getTestDb();
	return {
		workspace: await db.select().from(organization).where(eq(organization.id, workspaceId)),
		pipelines: await db.select().from(pipeline).where(eq(pipeline.workspaceId, workspaceId)).orderBy(asc(pipeline.id)),
		stages: await db
			.select()
			.from(stage)
			.where(eq(stage.workspaceId, workspaceId))
			.orderBy(asc(stage.position), asc(stage.id)),
		deals: await db.select().from(deal).where(eq(deal.workspaceId, workspaceId)).orderBy(asc(deal.id)),
		audit: await db.select().from(auditRow).where(eq(auditRow.workspaceId, workspaceId)),
	};
}

it("seeds Sales and its twelve sample deals exactly once when a workspace is created", async () => {
	const { headers } = await createSignedInUser();
	const {
		workspace: { id },
	} = await createTestWorkspace(headers);
	const seeded = await readSeed(id);
	const { pipelines, stages, deals } = seeded;
	expect(seeded.workspace).toMatchObject([{ id, defaultCurrency: "USD" }]);
	expect(isId("organization", id)).toBe(true);
	expect(pipelines).toMatchObject([{ name: "Sales" }]);
	const pipelineId = pipelines[0]?.id;
	expect(isId("pipeline", pipelineId ?? "")).toBe(true);
	expect(stages.map((s) => [s.name, s.isMeetingStage])).toEqual([
		["Lead", false],
		["Qualified", false],
		["Meeting booked", true],
		["Proposal", false],
		["Negotiation", false],
	]);
	expect(stages.every((s) => typeof s.position === "string" && s.position.length > 0)).toBe(true);
	expect(stages.every((s) => isId("stage", s.id) && s.pipelineId === pipelineId)).toBe(true);
	expect(deals).toHaveLength(12);
	expect(deals.filter((d) => d.currency === "USD")).toHaveLength(10);
	expect(deals.filter((d) => d.currency === "EUR")).toHaveLength(2);
	expect(deals.filter((d) => d.result === "won")).toHaveLength(1);
	expect(deals.filter((d) => d.result === "lost")).toHaveLength(1);
	expect(
		deals.every(
			(d) =>
				isId("deal", d.id) &&
				d.pipelineId === pipelineId &&
				typeof d.position === "string" &&
				d.position.length > 0 &&
				Number.isSafeInteger(d.amount) &&
				d.amount >= 100_000 &&
				d.amount <= 6_000_000
		)
	).toBe(true);
	expect(new Set(deals.map((d) => d.stageId))).toEqual(new Set(stages.map((s) => s.id)));
	expect(deals.find((d) => d.name === "Acme")).toMatchObject({ stageId: stages[0]?.id });
	expect(seeded.audit).toEqual([]);
	await getTestDb().transaction((tx) => seedWorkspace(tx, id));
	expect(await readSeed(id)).toEqual(seeded);
});

it("seeds a pipeline-less workspace only once under competing retries, using its currency's minor units", async () => {
	const {
		workspace: { id },
	} = await createSignedInUser();
	const db = getTestDb();
	await db.transaction(async (tx) => {
		await tx.delete(deal).where(eq(deal.workspaceId, id));
		await tx.delete(stage).where(eq(stage.workspaceId, id));
		await tx.delete(pipeline).where(eq(pipeline.workspaceId, id));
		await tx.update(organization).set({ defaultCurrency: "JPY" }).where(eq(organization.id, id));
	});
	await Promise.all([db.transaction((tx) => seedWorkspace(tx, id)), db.transaction((tx) => seedWorkspace(tx, id))]);
	const { pipelines, stages, deals } = await readSeed(id);
	expect(pipelines).toHaveLength(1);
	expect(stages).toHaveLength(5);
	expect(deals).toHaveLength(12);
	expect(deals.find((d) => d.name === "Acme")).toMatchObject({ amount: 4500, currency: "JPY" });
	expect(deals.find((d) => d.name === "Onda")).toMatchObject({ amount: 240_000, currency: "EUR" });
});
