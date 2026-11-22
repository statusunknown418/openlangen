import { organization } from "@openlangen/db/schema/auth";
import { eq } from "drizzle-orm";
import { expect, it } from "vitest";
import { addTestMember, createSignedInUser, getTestDb, postToAuth, requestAuth, requestRpc } from "../../src";

it("keeps the default currency through Better Auth edits and deletes the workspace's records with it", async () => {
	const db = getTestDb();
	const { workspace, headers } = await createSignedInUser();
	const workspaceId = workspace.id;
	const read = () => db.query.organization.findFirst({ where: { id: workspaceId } });
	await db.update(organization).set({ defaultCurrency: "EUR" }).where(eq(organization.id, workspaceId));
	const data = { name: "Renamed", slug: `renamed-${workspaceId}`, logo: "https://example.test/logo.png" };
	await postToAuth("/organization/update", { organizationId: workspaceId, data }, headers);
	// Members can't set it through Better Auth, whether the endpoint rejects or drops the field.
	const currencyEdit = { organizationId: workspaceId, data: { defaultCurrency: "GBP" } };
	await requestAuth("/organization/update", { headers, body: currencyEdit });
	expect(await read()).toMatchObject({ ...data, defaultCurrency: "EUR" });

	expect(await db.query.deal.findMany({ where: { workspaceId } })).toHaveLength(12);
	await postToAuth("/organization/delete", { organizationId: workspaceId }, headers);
	expect(await read()).toBeUndefined();
	expect(await db.query.deal.findMany({ where: { workspaceId } })).toEqual([]);
});

it("grants a custom role only its own workspace's statements, read again on every call until removal", async () => {
	const owner = await createSignedInUser();
	const other = await createSignedInUser();
	const workspaceId = owner.workspace.id;
	const role = "keymaker";
	const broad = { apiKey: ["create"] };
	await postToAuth(
		"/organization/create-role",
		{ organizationId: other.workspace.id, role, permission: broad },
		other.headers
	);
	const created = await postToAuth(
		"/organization/create-role",
		{ organizationId: workspaceId, role, permission: { deal: ["read"] } },
		owner.headers
	);
	const {
		roleData: { id: roleId },
	} = (await created.json()) as { roleData: { id: string } };
	const person = await addTestMember(workspaceId, "member");
	const memberId = person.member.id;
	await postToAuth("/organization/update-member-role", { organizationId: workspaceId, memberId, role }, owner.headers);
	const input = { workspaceId, name: "Zapier", access: "read" };
	const createKey = async () => (await requestRpc("apiKeys/create", input, person.headers)).status;

	expect(await createKey()).toBe(403);
	const widened = { organizationId: workspaceId, roleId, data: { permission: broad } };
	await postToAuth("/organization/update-role", widened, owner.headers);
	expect(await createKey()).toBe(200);
	const removal = { organizationId: workspaceId, memberIdOrEmail: memberId };
	await postToAuth("/organization/remove-member", removal, owner.headers);
	expect(await createKey()).toBe(403);
});
