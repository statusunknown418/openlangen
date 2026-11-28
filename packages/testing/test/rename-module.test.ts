import { ForbiddenError, InvalidInputError, renameModule } from "@openlangen/core";
import { newId } from "@openlangen/id";
import { expect, it } from "vitest";
import { addTestMember, createSignedInUser, getTestDb } from "../src";

it("lets an admin rename Deals, preserves the row ID on re-rename, skips no-ops, and writes audit rows", async () => {
	const db = getTestDb();
	const owner = await createSignedInUser();
	const admin = await addTestMember(owner.workspace.id, "admin");
	const workspaceId = owner.workspace.id;
	const firstId = newId("labelOverride");
	const secondId = newId("labelOverride");

	// Renaming to the default "Deals" when no row exists is a no-op.
	const initialNoop = await db.transaction((tx) =>
		renameModule(
			tx,
			{ kind: "member", userId: admin.user.id },
			{ workspaceId, moduleKey: "deals", label: "  Deals  ", id: firstId }
		)
	);
	expect(initialNoop.labelOverride).toBeNull();
	expect(await db.query.labelOverride.findMany({ where: { workspaceId } })).toEqual([]);
	expect(await db.query.auditRow.findMany({ where: { workspaceId } })).toEqual([]);

	// First rename inserts with the client-supplied lbl_ ID and writes an audit row.
	const created = await db.transaction((tx) =>
		renameModule(
			tx,
			{ kind: "member", userId: admin.user.id },
			{ workspaceId, moduleKey: "deals", label: "  Projects  ", id: firstId }
		)
	);
	expect(created.labelOverride).toMatchObject({
		id: firstId,
		workspaceId,
		moduleKey: "deals",
		label: "Projects",
	});

	// Re-renaming to the same label writes nothing.
	const unchanged = await db.transaction((tx) =>
		renameModule(
			tx,
			{ kind: "member", userId: admin.user.id },
			{ workspaceId, moduleKey: "deals", label: "Projects", id: secondId }
		)
	);
	expect(unchanged.labelOverride?.id).toBe(firstId);

	// Second rename keeps the original ID and records from: "Projects" -> to: "Deals".
	const reverted = await db.transaction((tx) =>
		renameModule(
			tx,
			{ kind: "member", userId: admin.user.id },
			{ workspaceId, moduleKey: "deals", label: "Deals", id: secondId }
		)
	);
	expect(reverted.labelOverride).toMatchObject({
		id: firstId,
		workspaceId,
		moduleKey: "deals",
		label: "Deals",
	});

	const audits = await db.query.auditRow.findMany({
		where: { workspaceId },
		orderBy: { createdAt: "asc" },
	});
	expect(audits).toEqual([
		expect.objectContaining({
			action: "module.renamed",
			recordId: firstId,
			changes: { label: { from: "Deals", to: "Projects" } },
			actorKind: "member",
			actorId: admin.member.id,
			onBehalfOfMemberId: null,
		}),
		expect.objectContaining({
			action: "module.renamed",
			recordId: firstId,
			changes: { label: { from: "Projects", to: "Deals" } },
			actorKind: "member",
			actorId: admin.member.id,
			onBehalfOfMemberId: null,
		}),
	]);
});

it("refuses plain members, non-settings actors (api_key, mcp_client, job), and invalid input", async () => {
	const db = getTestDb();
	const owner = await createSignedInUser();
	const plainMember = await addTestMember(owner.workspace.id, "member");
	const workspaceId = owner.workspace.id;
	const id = newId("labelOverride");

	// Plain member lacks customization:update.
	await expect(
		db.transaction((tx) =>
			renameModule(
				tx,
				{ kind: "member", userId: plainMember.user.id },
				{ workspaceId, moduleKey: "deals", label: "Projects", id }
			)
		)
	).rejects.toThrow(ForbiddenError);

	// Settings rule: api_key, mcp_client and job are refused even with broad grants / owner user.
	await expect(
		db.transaction((tx) =>
			renameModule(
				tx,
				{ kind: "api_key", keyId: newId("apikey"), workspaceId, grants: { customization: ["update"] } },
				{ workspaceId, moduleKey: "deals", label: "Projects", id }
			)
		)
	).rejects.toThrow(ForbiddenError);

	await expect(
		db.transaction((tx) =>
			renameModule(
				tx,
				{
					kind: "mcp_client",
					clientId: newId("oauthClient"),
					userId: owner.user.id,
					grants: { customization: ["update"] },
				},
				{ workspaceId, moduleKey: "deals", label: "Projects", id }
			)
		)
	).rejects.toThrow(ForbiddenError);

	await expect(
		db.transaction((tx) =>
			renameModule(
				tx,
				{ kind: "job", jobId: newId("job"), userId: owner.user.id },
				{ workspaceId, moduleKey: "deals", label: "Projects", id }
			)
		)
	).rejects.toThrow(ForbiddenError);

	// Kyla acting on behalf of an owner IS allowed and records onBehalfOfMemberId.
	const kylaRunId = "run_kyla_1";
	const byKyla = await db.transaction((tx) =>
		renameModule(
			tx,
			{ kind: "kyla", runId: kylaRunId, userId: owner.user.id },
			{ workspaceId, moduleKey: "deals", label: "Pipeline", id }
		)
	);
	expect(byKyla.labelOverride?.label).toBe("Pipeline");

	// Invalid inputs: unknown moduleKey, empty trimmed label, >40 chars, invalid IDs.
	const badInputs = [
		{ workspaceId, moduleKey: "contacts", label: "People", id },
		{ workspaceId, moduleKey: "deals", label: "   ", id },
		{ workspaceId, moduleKey: "deals", label: "a".repeat(41), id },
		{ workspaceId, moduleKey: "deals", label: "Valid", id: "bad_id" },
	];
	await Promise.all(
		badInputs.map((input) =>
			expect(
				db.transaction((tx) => renameModule(tx, { kind: "member", userId: owner.user.id }, input))
			).rejects.toThrow(InvalidInputError)
		)
	);
});
