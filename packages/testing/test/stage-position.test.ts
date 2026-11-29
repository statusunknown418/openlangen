import { type Actor, getPipeline } from "@openlangen/core";
import { deal, pipeline, stage } from "@openlangen/db/schema/app";
import { newId } from "@openlangen/id";
import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { createSignedInUser, getTestDb } from "../src";

it("orders stages by ASCII byte order across the case boundary and breaks ties by id", async () => {
	const { user, workspace } = await createSignedInUser();
	const db = getTestDb();
	const [existingPipeline] = await db.select().from(pipeline).where(eq(pipeline.workspaceId, workspace.id));
	if (!existingPipeline) {
		throw new Error("Workspace lacks a seeded pipeline");
	}
	const pipelineId = existingPipeline.id;

	const [firstTieId, secondTieId] = [newId("stage"), newId("stage")].sort();
	if (!(firstTieId && secondTieId)) {
		throw new Error("Failed to generate stage IDs");
	}

	await db.transaction(async (tx) => {
		await tx.delete(deal).where(eq(deal.workspaceId, workspace.id));
		await tx.delete(stage).where(eq(stage.workspaceId, workspace.id));
		await tx.insert(stage).values([
			{ id: newId("stage"), workspaceId: workspace.id, pipelineId, name: "After boundary", position: "a0" },
			{ id: secondTieId, workspaceId: workspace.id, pipelineId, name: "Tie second", position: "a1" },
			{ id: newId("stage"), workspaceId: workspace.id, pipelineId, name: "Before boundary", position: "Zz" },
			{ id: firstTieId, workspaceId: workspace.id, pipelineId, name: "Tie first", position: "a1" },
		]);
	});

	const actor: Actor = { kind: "member", userId: user.id };
	const { pipeline: loaded } = await db.transaction((tx) => getPipeline(tx, actor, { workspaceId: workspace.id }));

	// JavaScript default string sort puts "Zz" (0x5a) before "a0" (0x61).
	expect(loaded.stages.map((s) => [s.position, s.name])).toEqual([
		["Zz", "Before boundary"],
		["a0", "After boundary"],
		["a1", "Tie first"],
		["a1", "Tie second"],
	]);
	expect(loaded.stages.map((s) => s.position)).toEqual(["a0", "a1", "Zz", "a1"].sort());

	const columnCollation = await db.execute<{ collname: string }>(sql`
		SELECT c.collname
		FROM pg_attribute a
		JOIN pg_collation c ON c.oid = a.attcollation
		WHERE a.attrelid = 'public.stage'::regclass
			AND a.attname = 'position'
	`);
	expect(columnCollation.rows).toEqual([{ collname: "C" }]);

	const indexCollation = await db.execute<{ collname: string }>(sql`
		SELECT c.collname
		FROM pg_index i
		JOIN LATERAL unnest(i.indcollation) WITH ORDINALITY AS k(colloid, pos) ON true
		JOIN pg_collation c ON c.oid = k.colloid
		WHERE i.indexrelid = 'public.stage_pipeline_position_idx'::regclass
			AND k.pos = 2
	`);
	expect(indexCollation.rows).toEqual([{ collname: "C" }]);
});

it("uses COLLATE C on deal.position and its index and orders deals across the Zz/a0 case boundary", async () => {
	const { workspace } = await createSignedInUser();
	const db = getTestDb();
	const lead = await db.query.stage.findFirst({ where: { workspaceId: workspace.id, name: "Lead" } });
	if (!lead) {
		throw new Error("Workspace lacks a seeded Lead stage");
	}

	const [firstTieId, secondTieId] = [newId("deal"), newId("deal")].sort();
	if (!(firstTieId && secondTieId)) {
		throw new Error("Failed to generate deal IDs");
	}

	await db.transaction(async (tx) => {
		await tx.delete(deal).where(eq(deal.stageId, lead.id));
		await tx.insert(deal).values([
			{
				id: newId("deal"),
				workspaceId: workspace.id,
				pipelineId: lead.pipelineId,
				stageId: lead.id,
				name: "After boundary",
				position: "a0",
				amount: 100_000,
				currency: "USD",
			},
			{
				id: secondTieId,
				workspaceId: workspace.id,
				pipelineId: lead.pipelineId,
				stageId: lead.id,
				name: "Tie second",
				position: "a1",
				amount: 100_000,
				currency: "USD",
			},
			{
				id: newId("deal"),
				workspaceId: workspace.id,
				pipelineId: lead.pipelineId,
				stageId: lead.id,
				name: "Before boundary",
				position: "Zz",
				amount: 100_000,
				currency: "USD",
			},
			{
				id: firstTieId,
				workspaceId: workspace.id,
				pipelineId: lead.pipelineId,
				stageId: lead.id,
				name: "Tie first",
				position: "a1",
				amount: 100_000,
				currency: "USD",
			},
		]);
	});

	const ordered = await db
		.select({ name: deal.name, position: deal.position })
		.from(deal)
		.where(eq(deal.stageId, lead.id))
		.orderBy(deal.position, deal.id);

	expect(ordered.map((d) => [d.position, d.name])).toEqual([
		["Zz", "Before boundary"],
		["a0", "After boundary"],
		["a1", "Tie first"],
		["a1", "Tie second"],
	]);

	const columnCollation = await db.execute<{ collname: string }>(sql`
		SELECT c.collname
		FROM pg_attribute a
		JOIN pg_collation c ON c.oid = a.attcollation
		WHERE a.attrelid = 'public.deal'::regclass
			AND a.attname = 'position'
	`);
	expect(columnCollation.rows).toEqual([{ collname: "C" }]);

	const indexCollation = await db.execute<{ collname: string }>(sql`
		SELECT c.collname
		FROM pg_index i
		JOIN LATERAL unnest(i.indcollation) WITH ORDINALITY AS k(colloid, pos) ON true
		JOIN pg_collation c ON c.oid = k.colloid
		WHERE i.indexrelid = 'public.deal_workspace_stage_position_idx'::regclass
			AND k.pos = 3
	`);
	expect(indexCollation.rows).toEqual([{ collname: "C" }]);
});
