import { readFile } from "node:fs/promises";
import { workspace } from "@openlangen/db/schema/app";
import { member, organization, organizationRole, user } from "@openlangen/db/schema/auth";
import { isId, newId } from "@openlangen/id";
import { eq, sql } from "drizzle-orm";
import { expect, it } from "vitest";
import { createSignedInUser, createTestWorkspace, getTestDb, requestAuth } from "../../src";

async function post(path: string, headers: Headers, body: unknown) {
	const response = await requestAuth(path, { headers, body });
	if (!response.ok) {
		throw new Error(`${path}: ${response.status} ${await response.text()}`);
	}
	return response;
}

it("mirrors organization edits without resetting currency, and cascades deletion", async () => {
	const db = getTestDb();
	const { headers } = await createSignedInUser();
	const { workspace: org } = await createTestWorkspace(headers);
	const where = { id: org.id };
	expect(await db.query.workspace.findFirst({ where })).toMatchObject({
		id: org.id,
		name: org.name,
		slug: org.slug,
		defaultCurrency: "USD",
	});
	await db.update(workspace).set({ defaultCurrency: "EUR" }).where(eq(workspace.id, org.id));
	const data = { name: "Renamed", slug: `renamed-${org.id}`, logo: "https://example.test/logo.png" };
	await post("/organization/update", headers, { organizationId: org.id, data });
	expect(await db.query.workspace.findFirst({ where })).toMatchObject({ ...data, defaultCurrency: "EUR" });

	await post("/organization/delete", headers, { organizationId: org.id });
	expect(await db.query.workspace.findFirst({ where })).toBeUndefined();
	expect(await db.query.workspaceMember.findMany({ where: { workspaceId: org.id } })).toEqual([]);
	expect(await db.query.deal.findMany({ where: { workspaceId: org.id } })).toEqual([]);
});

it("mirrors membership, fans profile changes out to every workspace and removes only the departed membership", async () => {
	const db = getTestDb();
	const owner = await createSignedInUser();
	const person = await createSignedInUser();
	const organizationId = owner.workspace.id;
	const image = "https://example.test/avatar.png";
	await post("/update-user", person.headers, { image });
	const invitation = await post("/organization/invite-member", owner.headers, {
		organizationId,
		email: person.user.email,
		role: "member",
	});
	const { id: invitationId } = (await invitation.json()) as { id: string };
	const accepted = await post("/organization/accept-invitation", person.headers, { invitationId });
	const {
		member: { id: memberId },
	} = (await accepted.json()) as { member: { id: string } };
	const readMember = () => db.query.workspaceMember.findFirst({ where: { id: memberId } });
	expect(await readMember()).toMatchObject({
		workspaceId: organizationId,
		userId: person.user.id,
		role: "member",
		displayName: person.user.name,
		email: person.user.email,
		image,
	});

	await post("/organization/update-member-role", owner.headers, { organizationId, memberId, role: "admin" });
	expect((await readMember())?.role).toBe("admin");
	const username = `Ann${person.user.id.slice(-12)}`;
	await post("/update-user", person.headers, { name: "Ann", username, displayUsername: username });
	const profiles = await db.query.workspaceMember.findMany({
		where: { userId: person.user.id },
		columns: { displayName: true, username: true },
	});
	expect(profiles).toEqual([
		{ displayName: "Ann", username },
		{ displayName: "Ann", username },
	]);

	await post("/organization/remove-member", owner.headers, { organizationId, memberIdOrEmail: memberId });
	expect(await readMember()).toBeUndefined();
	expect(
		await db.query.workspaceMember.findFirst({ where: { workspaceId: person.workspace.id, userId: person.user.id } })
	).toBeDefined();
});

it("mirrors custom role creation, permission updates and deletion through Better Auth", async () => {
	const db = getTestDb();
	const owner = await createSignedInUser();
	const organizationId = owner.workspace.id;
	const permission = { deal: ["read"] };
	const created = await post("/organization/create-role", owner.headers, {
		organizationId,
		role: "observer",
		permission,
	});
	const {
		roleData: { id: roleId },
	} = (await created.json()) as { roleData: { id: string } };
	expect(isId("organizationRole", roleId)).toBe(true);
	const readRole = () => db.query.workspaceRole.findFirst({ where: { id: roleId } });
	expect(await readRole()).toEqual({ id: roleId, workspaceId: organizationId, role: "observer", permission });
	const expanded = { deal: ["read", "update"] };
	await post("/organization/update-role", owner.headers, { organizationId, roleId, data: { permission: expanded } });
	expect((await readRole())?.permission).toEqual(expanded);
	await post("/organization/delete-role", owner.headers, { organizationId, roleId });
	expect(await readRole()).toBeUndefined();
});

it("sees the mirror in the auth writer's transaction and rolls back both rows", async () => {
	const db = getTestDb();
	const owner = await createSignedInUser();
	const person = await createSignedInUser();
	const id = newId("member");
	const where = { id };
	await expect(
		db.transaction(async (tx) => {
			await tx
				.insert(member)
				.values({ id, organizationId: owner.workspace.id, userId: person.user.id, createdAt: new Date() });
			expect(await tx.query.workspaceMember.findFirst({ where })).toMatchObject({ id, userId: person.user.id });
			throw new Error("deliberate rollback");
		})
	).rejects.toThrow("deliberate rollback");
	expect(await db.query.member.findFirst({ where })).toBeUndefined();
	expect(await db.query.workspaceMember.findFirst({ where })).toBeUndefined();
});

it("backfills pre-trigger organizations, member profiles and custom roles without changing existing mirrors", async () => {
	const migration = await readFile(
		new URL("../../../db/src/migrations/20261122010121_workspace_mirrors/migration.sql", import.meta.url),
		"utf8"
	);
	const backfill = migration.split("--> statement-breakpoint").at(-1);
	if (!backfill) {
		throw new Error("Missing workspace backfill migration statement");
	}
	const workspaceId = newId("organization");
	const userId = newId("user");
	const memberId = newId("member");
	const roleId = newId("organizationRole");
	const email = `${userId}@example.test`;
	const permission = { deal: ["read"] };
	await getTestDb().transaction(async (tx) => {
		// Disable triggers on this test connection only, not on concurrent writers' tables.
		await tx.execute(sql`SET LOCAL session_replication_role = replica`);
		await tx
			.insert(user)
			.values({ id: userId, email, name: "Legacy user", displayUsername: "Legacy", image: "old.png" });
		await tx.insert(organization).values({ id: workspaceId, name: "Legacy", slug: workspaceId, createdAt: new Date() });
		await tx
			.insert(member)
			.values({ id: memberId, organizationId: workspaceId, userId, role: "observer", createdAt: new Date() });
		await tx
			.insert(organizationRole)
			.values({ id: roleId, organizationId: workspaceId, role: "observer", permission: JSON.stringify(permission) });
		await tx.execute(sql`SET LOCAL session_replication_role = origin`);
		const readMirrors = async () => ({
			organization: await tx.query.workspace.findFirst({ where: { id: workspaceId } }),
			member: await tx.query.workspaceMember.findFirst({ where: { id: memberId } }),
			role: await tx.query.workspaceRole.findFirst({ where: { id: roleId } }),
		});
		expect(await readMirrors()).toEqual({ organization: undefined, member: undefined, role: undefined });
		await tx.execute(sql.raw(backfill));
		expect(await readMirrors()).toEqual({
			organization: { id: workspaceId, name: "Legacy", slug: workspaceId, logo: null, defaultCurrency: "USD" },
			member: {
				id: memberId,
				workspaceId,
				userId,
				role: "observer",
				displayName: "Legacy user",
				image: "old.png",
				email,
				username: "Legacy",
			},
			role: { id: roleId, workspaceId, role: "observer", permission },
		});
		await tx.update(workspace).set({ defaultCurrency: "CAD" }).where(eq(workspace.id, workspaceId));
		const beforeRepeat = await readMirrors();
		await tx.execute(sql.raw(backfill));
		expect(await readMirrors()).toEqual(beforeRepeat);
	});
});
