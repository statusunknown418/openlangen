import { type IdModel, isId } from "@openlangen/id";
import { expect, it } from "vitest";
import { createSignedInUser, createTestWorkspace, getTestAuth, getTestDb } from "../../src";

function expectId(model: IdModel, value: string | undefined) {
	expect(isId(model, value ?? ""), `"${value}" should be a ${model} ID`).toBe(true);
}

/** Signs up a user, creates their workspace, and reads back every row that created. */
async function signUpWithWorkspace() {
	const { user, headers } = await createSignedInUser();
	const { workspace, member } = await createTestWorkspace(headers);
	const stored = await getTestDb().query.user.findFirst({
		where: { id: user.id },
		with: { sessions: true, accounts: true, members: { with: { organization: true } } },
	});
	return {
		user: stored?.id,
		session: stored?.sessions[0]?.id,
		account: stored?.accounts[0]?.id,
		member: stored?.members[0]?.id,
		organization: stored?.members[0]?.organization?.id,
		returned: { user: user.id, member: member.id, organization: workspace.id },
	};
}

it("stores a prefixed ID on every row that sign-up and workspace creation write", async () => {
	const { returned, ...stored } = await signUpWithWorkspace();

	expectId("user", stored.user);
	expectId("session", stored.session);
	expectId("account", stored.account);
	expectId("organization", stored.organization);
	expectId("member", stored.member);
	expect(returned).toEqual({ user: stored.user, member: stored.member, organization: stored.organization });
});

it("gives two users in the same test different IDs for every row", async () => {
	const first = await signUpWithWorkspace();
	const second = await signUpWithWorkspace();
	const ids = [first, second].flatMap(({ returned: _, ...stored }) => Object.values(stored));

	expect(ids).toHaveLength(10);
	expect(new Set(ids).size).toBe(10);
});

it("fails Better Auth's ID generation for a model with no prefix, naming it", async () => {
	const context = await getTestAuth().$context;

	expect(() => context.generateId({ model: "team" })).toThrow('No ID prefix for model "team"');
});
