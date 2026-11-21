import { isId } from "@openlangen/id";
import { expect, it } from "vitest";
import { createSignedInUser, createTestWorkspace, getTestAuth, getTestDb } from "../../src";

/** Signs up a user, which creates their workspace, and reads back the ID of every row that wrote. */
async function signUpWithWorkspace() {
	const { user } = await createSignedInUser();
	const stored = await getTestDb().query.user.findFirst({
		where: { id: user.id },
		with: { sessions: true, members: { with: { organization: true } } },
	});
	return [stored?.id, stored?.sessions[0]?.id, stored?.members[0]?.id, stored?.members[0]?.organization?.id];
}

it("gives two users in the same test different IDs for every row", async () => {
	const first = await signUpWithWorkspace();
	const second = await signUpWithWorkspace();
	const ids = [...first, ...second];

	expect(ids).not.toContain(undefined);
	expect(new Set(ids).size).toBe(8);
});

it("creates a second workspace through the handler and returns its stored owner", async () => {
	const { user, headers, workspace: firstWorkspace } = await createSignedInUser();
	const { workspace, member } = await createTestWorkspace(headers);

	expect(workspace.id).not.toBe(firstWorkspace.id);
	expect(isId("organization", workspace.id)).toBe(true);
	expect(isId("member", member.id)).toBe(true);
	const stored = await getTestDb().query.member.findFirst({ where: { id: member.id }, with: { organization: true } });
	expect(stored).toMatchObject({
		userId: user.id,
		role: "owner",
		organization: { id: workspace.id, slug: workspace.slug },
	});
});

it("fails Better Auth's ID generation for a model with no prefix, naming it", async () => {
	const context = await getTestAuth().$context;

	expect(() => context.generateId({ model: "team" })).toThrow('No ID prefix for model "team"');
});
