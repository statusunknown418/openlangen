import { createPublicApiHandler } from "@openlangen/api/public";
import { pipeline, stage } from "@openlangen/db/schema/app";
import { newId } from "@openlangen/id";
import { expect, it } from "vitest";
import { createSignedInUser, createTestApiKey, getTestAuth, getTestDb, requestAuth } from "../src";

async function fixture(access: "read" | "read_and_move" = "read_and_move") {
	const owner = await createSignedInUser();
	const key = await createTestApiKey({ ...owner, access });
	const db = getTestDb();
	const [deal, qualified] = await Promise.all([
		db.query.deal.findFirst({ where: { workspaceId: owner.workspace.id, name: "Acme" } }),
		db.query.stage.findFirst({ where: { workspaceId: owner.workspace.id, name: "Qualified" } }),
	]);
	if (!(deal && qualified)) {
		throw new Error("Workspace lacks Acme or Qualified");
	}
	const handle = createPublicApiHandler({ auth: getTestAuth(), db });
	function request(path: string, body?: unknown, secret: string | null = key.secret) {
		const headers = new Headers({ "content-type": "application/json" });
		if (secret !== null) {
			headers.set("x-api-key", secret);
		}
		return handle(
			new Request(`http://localhost/api/v1${path}`, {
				headers,
				method: body === undefined ? "GET" : "POST",
				body: JSON.stringify(body),
			})
		);
	}
	const move = (stageId: string, dealId = deal.id) => request(`/deals/${dealId}/stage`, { stageId });
	const stored = () => db.query.deal.findFirst({ where: { id: deal.id } });
	const audit = () => db.query.auditRow.findMany({ where: { workspaceId: owner.workspace.id, recordId: deal.id } });
	return { ...owner, key, deal, qualified, request, move, stored, audit };
}

it("moves Acme once, records the API key and leaves an idempotent retry unchanged", async () => {
	const f = await fixture();
	const response = await f.move(f.qualified.id);
	expect(response.status).toBe(200);
	const updated = await response.json();
	expect(updated).toMatchObject({
		id: f.deal.id,
		name: "Acme",
		stageId: f.qualified.id,
		currency: f.deal.currency,
		amount: f.deal.amount,
	});
	expect(updated).not.toHaveProperty("position");
	expect(await f.stored()).toMatchObject({ stageId: f.qualified.id });
	const retry = await f.move(f.qualified.id);
	expect(retry.status).toBe(200);
	expect(await retry.json()).toEqual(updated);
	expect(await f.audit()).toEqual([
		expect.objectContaining({
			action: "deal.stage_changed",
			recordId: f.deal.id,
			changes: { stageId: { from: f.deal.stageId, to: f.qualified.id } },
			actorKind: "api_key",
			actorId: f.key.id,
			onBehalfOfMemberId: null,
		}),
	]);
});

it("lets read-only keys read ordered stages and filter deals, but never move them", async () => {
	const f = await fixture("read");
	const pipelineResponse = await f.request("/pipeline");
	expect(pipelineResponse.status).toBe(200);
	const { stages } = (await pipelineResponse.json()) as { stages: { position: number; isMeetingStage: boolean }[] };
	expect(stages.map(({ position }) => position)).toEqual([0, 1, 2, 3, 4]);
	expect(stages.filter((s) => s.isMeetingStage)).toEqual([expect.objectContaining({ name: "Meeting booked" })]);
	const list = await f.request(`/deals?stageId=${f.deal.stageId}`);
	expect(list.status).toBe(200);
	const { deals } = (await list.json()) as { deals: { id: string; stageId: string }[] };
	expect(deals.map((d) => d.id)).toContain(f.deal.id);
	expect(deals.every((d) => d.stageId === f.deal.stageId)).toBe(true);
	const denied = await f.move(f.qualified.id);
	expect(denied.status).toBe(403);
	expect(await denied.json()).toMatchObject({ code: "FORBIDDEN" });
	expect(await f.stored()).toMatchObject({ stageId: f.deal.stageId });
	expect(await f.audit()).toEqual([]);
});

it("conceals other workspaces' deals and stages", async () => {
	const [a, b] = await Promise.all([fixture(), fixture()]);
	await Promise.all(
		[a.move(a.qualified.id, b.deal.id), a.move(b.qualified.id), a.request(`/deals?stageId=${b.qualified.id}`)].map(
			async (pending) => {
				const response = await pending;
				expect(response.status).toBe(404);
				expect(await response.json()).toMatchObject({ code: "NOT_FOUND" });
			}
		)
	);
	await Promise.all(
		[a, b].map(async (f) => {
			expect(await f.stored()).toMatchObject({ stageId: f.deal.stageId });
			expect(await f.audit()).toEqual([]);
		})
	);
});

it("names the invalid field and never moves a deal across pipelines", async () => {
	const f = await fixture();
	const pipelineId = newId("pipeline");
	const otherStage = newId("stage");
	await getTestDb().insert(pipeline).values({ id: pipelineId, workspaceId: f.workspace.id, name: "Renewals" });
	await getTestDb()
		.insert(stage)
		.values({ id: otherStage, workspaceId: f.workspace.id, pipelineId, name: "First", position: "a0" });
	const cases = [
		[f.move(otherStage), "stageId"],
		[f.request(`/deals/${f.deal.id}/stage`, {}), "stageId"],
		[f.move(f.deal.id), "stageId"],
		[f.move(f.qualified.id, "invalid"), "dealId"],
	] as const;
	await Promise.all(
		cases.map(async ([pending, field]) => {
			const response = await pending;
			expect(response.status).toBe(422);
			expect(await response.json()).toMatchObject({
				code: "UNPROCESSABLE_CONTENT",
				data: { issues: expect.arrayContaining([expect.objectContaining({ path: expect.arrayContaining([field]) })]) },
			});
		})
	);
	expect(await f.stored()).toMatchObject({ stageId: f.deal.stageId });
	expect(await f.audit()).toEqual([]);
});

it("rejects missing, unknown and disabled credentials identically on the next request", async () => {
	const f = await fixture();
	const disabled = await requestAuth("/api-key/update", {
		headers: f.headers,
		body: { configId: "workspace", keyId: f.key.id, enabled: false },
	});
	expect(disabled.status).toBe(200);
	await Promise.all(
		[null, "olk_not_a_key", f.key.secret].map(async (secret) => {
			const response = await f.request(`/deals/${f.deal.id}/stage`, { stageId: f.qualified.id }, secret);
			expect(response.status).toBe(401);
			expect(await response.json()).toMatchObject({ code: "UNAUTHORIZED", message: "Invalid or disabled API key" });
		})
	);
	expect(await f.stored()).toMatchObject({ stageId: f.deal.stageId });
	expect(await f.audit()).toEqual([]);
});

it("limits each key and reports how many seconds to wait", async () => {
	const f = await fixture();
	await getTestAuth().api.updateApiKey({
		body: { configId: "workspace", userId: f.user.id, keyId: f.key.id, rateLimitMax: 2 },
	});
	expect((await f.request("/deals")).status).toBe(200);
	expect((await f.request("/deals")).status).toBe(200);
	const limited = await f.request("/deals");
	expect(limited.status).toBe(429);
	const seconds = Number(limited.headers.get("Retry-After"));
	expect(seconds).toBeGreaterThanOrEqual(1);
	expect(seconds).toBeLessThanOrEqual(60);
});
