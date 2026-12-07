import { createPublicApiHandler } from "@openlangen/api/public";
import { session as sessionTable } from "@openlangen/db/schema/auth";
import { newId } from "@openlangen/id";
import {
	addTestMember,
	createSignedInUser,
	createTestApiKey,
	getTestAuth,
	getTestDb,
	postToAuth,
} from "@openlangen/testing";
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { mintZeroToken, requestZeroToken, runSyncedQuery, zeroPush, zeroQuery } from "./zero-helpers";

interface PushMutationResult {
	id: { clientID: string; id: number };
	result: { data?: unknown; error?: string; message?: string };
}

interface PushBody {
	kind?: string;
	mutations: PushMutationResult[];
}

function decodeJwtPayload(token: string): Record<string, unknown> {
	const [, payloadPart] = token.split(".");
	if (!payloadPart) {
		throw new Error("Invalid JWT format");
	}
	return JSON.parse(Buffer.from(payloadPart, "base64url").toString("utf8")) as Record<string, unknown>;
}

async function seedFixture() {
	const owner = await createSignedInUser();
	const db = getTestDb();
	const [deal, qualified] = await Promise.all([
		db.query.deal.findFirst({ where: { workspaceId: owner.workspace.id, name: "Acme" } }),
		db.query.stage.findFirst({ where: { workspaceId: owner.workspace.id, name: "Qualified" } }),
	]);
	if (!(deal && qualified)) {
		throw new Error("Seeded workspace lacks Acme or Qualified");
	}
	return { ...owner, deal, qualified };
}

it("moves a deal through Zero and writes the same audit row as the public API (exit test 1, board half)", async () => {
	const f = await seedFixture();
	const db = getTestDb();
	const member = await addTestMember(f.workspace.id, "member");
	const { token } = await mintZeroToken(member.headers);

	// 1. Move from Lead -> Qualified via Zero mutator.
	const moveResponse = await zeroPush(token, [
		{
			name: "deal.moveToStage",
			args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.qualified.id },
		},
	]);
	expect(moveResponse.status).toBe(200);
	const moveBody = (await moveResponse.json()) as PushBody;
	expect(moveBody.mutations[0]?.result).toEqual({});

	const movedDeal = await db.query.deal.findFirst({ where: { id: f.deal.id } });
	expect(movedDeal?.stageId).toBe(f.qualified.id);

	const auditsAfterFirst = await db.query.auditRow.findMany({
		where: { workspaceId: f.workspace.id, recordId: f.deal.id },
		orderBy: { createdAt: "asc" },
	});
	expect(auditsAfterFirst).toHaveLength(1);
	expect(auditsAfterFirst[0]).toMatchObject({
		action: "deal.stage_changed",
		recordId: f.deal.id,
		changes: { stageId: { from: f.deal.stageId, to: f.qualified.id } },
		actorKind: "member",
		actorId: member.member.id,
		onBehalfOfMemberId: null,
	});

	// 2. Move back to Lead via Zero mutator.
	const backResponse = await zeroPush(token, [
		{
			name: "deal.moveToStage",
			args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.deal.stageId },
		},
	]);
	expect(backResponse.status).toBe(200);

	// 3. Move from Lead -> Qualified via public API key.
	const apiKey = await createTestApiKey({ workspace: f.workspace, headers: f.headers, access: "read_and_move" });
	const apiHandler = createPublicApiHandler({ auth: getTestAuth(), db });
	const apiResponse = await apiHandler(
		new Request(`http://localhost/api/v1/deals/${f.deal.id}/stage`, {
			method: "POST",
			headers: { "content-type": "application/json", "x-api-key": apiKey.secret },
			body: JSON.stringify({ stageId: f.qualified.id }),
		})
	);
	expect(apiResponse.status).toBe(200);

	const audits = await db.query.auditRow.findMany({
		where: { workspaceId: f.workspace.id, recordId: f.deal.id },
		orderBy: { createdAt: "asc" },
	});
	expect(audits).toHaveLength(3);
	const [boardAudit, , apiAudit] = audits;
	expect(boardAudit).toBeDefined();
	expect(apiAudit).toBeDefined();
	expect(boardAudit?.action).toBe(apiAudit?.action);
	expect(boardAudit?.recordId).toBe(apiAudit?.recordId);
	expect(boardAudit?.changes).toEqual(apiAudit?.changes);
	expect(boardAudit?.actorKind).toBe("member");
	expect(apiAudit?.actorKind).toBe("api_key");
});

it("persists manual deal position keys across and within stages and sorts board query by (position, id)", async () => {
	const f = await seedFixture();
	const db = getTestDb();
	const member = await addTestMember(f.workspace.id, "member");
	const { token } = await mintZeroToken(member.headers);

	// Move Acme from Lead to the top of Qualified using key "Zz" (sorts before "a0" under COLLATE "C").
	const moveTopRes = await zeroPush(token, [
		{
			name: "deal.moveToStage",
			args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.qualified.id, position: "Zz" },
		},
	]);
	expect(moveTopRes.status).toBe(200);
	expect(((await moveTopRes.json()) as PushBody).mutations[0]?.result).toEqual({});

	const boardAfterCrossMove = await runSyncedQuery<
		{ stages: { id: string; deals: { id: string; name: string; position: string }[] }[] } | undefined
	>(token, "board", { workspaceId: f.workspace.id });
	const qualifiedAfterCrossMove = boardAfterCrossMove?.stages.find((s) => s.id === f.qualified.id);
	expect(qualifiedAfterCrossMove?.deals.map((d) => d.name)).toEqual(["Acme", "Lumen Studio", "Fable Supply"]);

	// Reorder Acme within Qualified to sit between Lumen Studio ("a0") and Fable Supply ("a1").
	const reorderRes = await zeroPush(token, [
		{
			name: "deal.moveToStage",
			args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.qualified.id, position: "a0V" },
		},
	]);
	expect(reorderRes.status).toBe(200);
	expect(((await reorderRes.json()) as PushBody).mutations[0]?.result).toEqual({});

	const boardAfterReorder = await runSyncedQuery<
		{ stages: { id: string; deals: { id: string; name: string; position: string }[] }[] } | undefined
	>(token, "board", { workspaceId: f.workspace.id });
	const qualifiedAfterReorder = boardAfterReorder?.stages.find((s) => s.id === f.qualified.id);
	expect(qualifiedAfterReorder?.deals.map((d) => d.name)).toEqual(["Lumen Studio", "Acme", "Fable Supply"]);

	// Same-stage reorder does not write a second deal.stage_changed audit row.
	const audits = await db.query.auditRow.findMany({
		where: { workspaceId: f.workspace.id, recordId: f.deal.id },
	});
	expect(audits).toHaveLength(1);

	// Invalid position key is refused with no DB write.
	const badPosRes = await zeroPush(token, [
		{
			name: "deal.moveToStage",
			args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.qualified.id, position: "not a key!" },
		},
	]);
	expect(badPosRes.status).toBe(200);
	expect(((await badPosRes.json()) as PushBody).mutations[0]?.result).toMatchObject({ error: "app" });
	expect((await db.query.deal.findFirst({ where: { id: f.deal.id } }))?.position).toBe("a0V");
});

it("refuses a custom read-only role on deal.moveToStage with no DB write (exit test 2, Zero)", async () => {
	const f = await seedFixture();
	const db = getTestDb();
	await postToAuth(
		"/organization/create-role",
		{ organizationId: f.workspace.id, role: "viewer", permission: { deal: ["read"] } },
		f.headers
	);
	const viewer = await addTestMember(f.workspace.id, "member");
	await postToAuth(
		"/organization/update-member-role",
		{ organizationId: f.workspace.id, memberId: viewer.member.id, role: "viewer" },
		f.headers
	);

	const { token } = await mintZeroToken(viewer.headers);
	const response = await zeroPush(token, [
		{
			name: "deal.moveToStage",
			args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.qualified.id },
		},
	]);
	expect(response.status).toBe(200);
	const body = (await response.json()) as PushBody;
	expect(body.mutations[0]?.result).toMatchObject({
		error: "app",
		message: "You don't have permission to move deals in this workspace.",
	});

	expect((await db.query.deal.findFirst({ where: { id: f.deal.id } }))?.stageId).toBe(f.deal.stageId);
	expect(await db.query.auditRow.findMany({ where: { workspaceId: f.workspace.id, recordId: f.deal.id } })).toEqual([]);
});

it("enforces renameModule permissions, upsert ID stability, no-op handling, and validation", async () => {
	const f = await seedFixture();
	const db = getTestDb();
	const plainMember = await addTestMember(f.workspace.id, "member");
	const admin = await addTestMember(f.workspace.id, "admin");
	const memberToken = (await mintZeroToken(plainMember.headers)).token;
	const adminToken = (await mintZeroToken(admin.headers)).token;

	// Plain member refused.
	const firstId = newId("labelOverride");
	const deniedRes = await zeroPush(memberToken, [
		{
			name: "customization.renameModule",
			args: { workspaceId: f.workspace.id, moduleKey: "deals", label: "Projects", id: firstId },
		},
	]);
	expect(deniedRes.status).toBe(200);
	const deniedBody = (await deniedRes.json()) as PushBody;
	expect(deniedBody.mutations[0]?.result).toMatchObject({
		error: "app",
		message: "You don't have permission to rename modules in this workspace.",
	});
	expect(await db.query.labelOverride.findMany({ where: { workspaceId: f.workspace.id } })).toEqual([]);
	expect(await db.query.auditRow.findMany({ where: { workspaceId: f.workspace.id } })).toEqual([]);

	// Admin creates label override with client-supplied lbl_ ID.
	const createRes = await zeroPush(adminToken, [
		{
			name: "customization.renameModule",
			args: { workspaceId: f.workspace.id, moduleKey: "deals", label: "Projects", id: firstId },
		},
	]);
	expect(createRes.status).toBe(200);
	expect(((await createRes.json()) as PushBody).mutations[0]?.result).toEqual({});

	const rowsAfterFirst = await db.query.labelOverride.findMany({ where: { workspaceId: f.workspace.id } });
	expect(rowsAfterFirst).toEqual([expect.objectContaining({ id: firstId, moduleKey: "deals", label: "Projects" })]);

	// Second admin rename keeps the same ID and writes second audit row.
	const secondId = newId("labelOverride");
	const updateRes = await zeroPush(adminToken, [
		{
			name: "customization.renameModule",
			args: { workspaceId: f.workspace.id, moduleKey: "deals", label: "Opportunities", id: secondId },
		},
	]);
	expect(updateRes.status).toBe(200);
	expect(((await updateRes.json()) as PushBody).mutations[0]?.result).toEqual({});
	const rowsAfterSecond = await db.query.labelOverride.findMany({ where: { workspaceId: f.workspace.id } });
	expect(rowsAfterSecond).toEqual([
		expect.objectContaining({ id: firstId, moduleKey: "deals", label: "Opportunities" }),
	]);

	// Unchanged label writes nothing.
	const noopRes = await zeroPush(adminToken, [
		{
			name: "customization.renameModule",
			args: { workspaceId: f.workspace.id, moduleKey: "deals", label: "Opportunities", id: newId("labelOverride") },
		},
	]);
	expect(noopRes.status).toBe(200);
	expect(((await noopRes.json()) as PushBody).mutations[0]?.result).toEqual({});

	const audits = await db.query.auditRow.findMany({
		where: { workspaceId: f.workspace.id },
		orderBy: { createdAt: "asc" },
	});
	expect(audits).toEqual([
		expect.objectContaining({
			action: "module.renamed",
			recordId: firstId,
			changes: { label: { from: "Deals", to: "Projects" } },
			actorKind: "member",
			actorId: admin.member.id,
		}),
		expect.objectContaining({
			action: "module.renamed",
			recordId: firstId,
			changes: { label: { from: "Projects", to: "Opportunities" } },
			actorKind: "member",
			actorId: admin.member.id,
		}),
	]);

	// Empty trimmed or >40 char labels are refused with no writes.
	await Promise.all(
		["   ", "x".repeat(41)].map(async (badLabel) => {
			const badRes = await zeroPush(adminToken, [
				{
					name: "customization.renameModule",
					args: { workspaceId: f.workspace.id, moduleKey: "deals", label: badLabel, id: newId("labelOverride") },
				},
			]);
			expect(badRes.status).toBe(200);
			expect(((await badRes.json()) as PushBody).mutations[0]?.result).toMatchObject({ error: "app" });
		})
	);
	expect(await db.query.auditRow.findMany({ where: { workspaceId: f.workspace.id } })).toHaveLength(2);
});

it("scopes synced queries to membership and rejects missing, expired, and MCP tokens with 401", async () => {
	const [w1, w2, stranger] = await Promise.all([createSignedInUser(), createSignedInUser(), createSignedInUser()]);
	const w1Token = (await mintZeroToken(w1.headers)).token;
	const strangerToken = (await mintZeroToken(stranger.headers)).token;

	// Create a label override in both workspaces so moduleLabels has rows to scope.
	const w2Token = (await mintZeroToken(w2.headers)).token;
	await zeroPush(w1Token, [
		{
			name: "customization.renameModule",
			args: { workspaceId: w1.workspace.id, moduleKey: "deals", label: "W1 Deals", id: newId("labelOverride") },
		},
	]);
	await zeroPush(w2Token, [
		{
			name: "customization.renameModule",
			args: { workspaceId: w2.workspace.id, moduleKey: "deals", label: "W2 Deals", id: newId("labelOverride") },
		},
	]);

	// Member of W1 sees W1 rows and zero W2 rows.
	const w1Org = await runSyncedQuery<{ id: string; slug: string } | undefined>(w1Token, "workspaceBySlug", {
		slug: w1.workspace.slug,
	});
	expect(w1Org).toMatchObject({ id: w1.workspace.id, slug: w1.workspace.slug });
	expect(await runSyncedQuery(w1Token, "workspaceBySlug", { slug: w2.workspace.slug })).toBeUndefined();

	const w1Board = await runSyncedQuery<{ id: string; workspaceId: string; stages: { deals: unknown[] }[] } | undefined>(
		w1Token,
		"board",
		{ workspaceId: w1.workspace.id }
	);
	expect(w1Board?.workspaceId).toBe(w1.workspace.id);
	expect(w1Board?.stages).toHaveLength(5);
	expect(await runSyncedQuery(w1Token, "board", { workspaceId: w2.workspace.id })).toBeUndefined();

	const w1Labels = await runSyncedQuery<{ label: string }[]>(w1Token, "moduleLabels", { workspaceId: w1.workspace.id });
	expect(w1Labels).toEqual([expect.objectContaining({ label: "W1 Deals" })]);
	expect(await runSyncedQuery(w1Token, "moduleLabels", { workspaceId: w2.workspace.id })).toEqual([]);

	const w1Balance = await runSyncedQuery<{ balance: number; workspaceId: string } | undefined>(
		w1Token,
		"creditBalance",
		{ workspaceId: w1.workspace.id }
	);
	expect(w1Balance).toMatchObject({ workspaceId: w1.workspace.id, balance: 10_000_000 });
	expect(await runSyncedQuery(w1Token, "creditBalance", { workspaceId: w2.workspace.id })).toBeUndefined();

	// Stranger sees zero rows for W1.
	expect(await runSyncedQuery(strangerToken, "workspaceBySlug", { slug: w1.workspace.slug })).toBeUndefined();
	expect(await runSyncedQuery(strangerToken, "board", { workspaceId: w1.workspace.id })).toBeUndefined();
	expect(await runSyncedQuery(strangerToken, "moduleLabels", { workspaceId: w1.workspace.id })).toEqual([]);
	expect(await runSyncedQuery(strangerToken, "creditBalance", { workspaceId: w1.workspace.id })).toBeUndefined();

	// Expired token, MCP-audience token, and azp token all get 401 from both endpoints.
	const auth = getTestAuth();
	const now = Math.floor(Date.now() / 1000);
	const { token: expiredToken } = await auth.api.signJWT({
		body: { payload: { sub: w1.user.id, iat: now - 600, exp: now - 60 } },
	});
	const { token: mcpAudienceToken } = await auth.api.signJWT({
		body: { payload: { sub: w1.user.id, aud: "https://mcp.example.test", iat: now, exp: now + 300 } },
	});
	const { token: azpToken } = await auth.api.signJWT({
		body: { payload: { sub: w1.user.id, azp: "ocl_external_client", iat: now, exp: now + 300 } },
	});

	await Promise.all(
		[null, "not-a-jwt", expiredToken, mcpAudienceToken, azpToken].map(async (badToken) => {
			const qRes = await zeroQuery(badToken, [{ name: "board", args: { workspaceId: w1.workspace.id } }]);
			expect(qRes.status).toBe(401);
			const mRes = await zeroPush(badToken, [
				{
					name: "deal.moveToStage",
					args: { workspaceId: w1.workspace.id, dealId: newId("deal"), stageId: newId("stage") },
				},
			]);
			expect(mRes.status).toBe(401);
		})
	);
});

it("refuses a removed member's next mutation and returns zero rows from synced queries", async () => {
	const f = await seedFixture();
	const db = getTestDb();
	const member = await addTestMember(f.workspace.id, "member");
	const { token } = await mintZeroToken(member.headers);

	// Succeeds while a member.
	const okRes = await zeroPush(token, [
		{ name: "deal.moveToStage", args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.qualified.id } },
	]);
	expect(((await okRes.json()) as PushBody).mutations[0]?.result).toEqual({});

	// Admin removes the member through Better Auth's removeMember.
	await postToAuth(
		"/organization/remove-member",
		{ organizationId: f.workspace.id, memberIdOrEmail: member.member.id },
		f.headers
	);

	// Next mutation with the still-valid token is refused, with no change and no new audit row.
	const refusedRes = await zeroPush(token, [
		{ name: "deal.moveToStage", args: { workspaceId: f.workspace.id, dealId: f.deal.id, stageId: f.deal.stageId } },
	]);
	expect(refusedRes.status).toBe(200);
	expect(((await refusedRes.json()) as PushBody).mutations[0]?.result).toMatchObject({
		error: "app",
		message: "You don't have permission to move deals in this workspace.",
	});
	expect((await db.query.deal.findFirst({ where: { id: f.deal.id } }))?.stageId).toBe(f.qualified.id);
	expect(
		await db.query.auditRow.findMany({ where: { workspaceId: f.workspace.id, recordId: f.deal.id } })
	).toHaveLength(1);

	// Synced board and credit balance queries now return no rows.
	expect(await runSyncedQuery(token, "board", { workspaceId: f.workspace.id })).toBeUndefined();
	expect(await runSyncedQuery(token, "creditBalance", { workspaceId: f.workspace.id })).toBeUndefined();
});

it("mints a minimal sub-only JWT and rejects missing or deleted sessions despite cookie cache", async () => {
	// No session -> 401.
	const unauth = await requestZeroToken();
	expect(unauth.status).toBe(401);

	// Valid session -> sub is user ID, no email in payload.
	const user = await createSignedInUser();
	const { token, expiresAt } = await mintZeroToken(user.headers);
	const payload = decodeJwtPayload(token);
	expect(payload.sub).toBe(user.user.id);
	expect(payload.email).toBeUndefined();
	expect(expiresAt).toBeGreaterThan(Date.now());

	// Delete the session row directly while the signed cookie cache is still fresh -> 401.
	await getTestDb().delete(sessionTable).where(eq(sessionTable.userId, user.user.id));
	const revoked = await requestZeroToken(user.headers);
	expect(revoked.status).toBe(401);
});
