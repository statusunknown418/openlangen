import type { GenericEndpointContext } from "better-auth";
import { dispatchAuthEndpoint } from "better-auth/api";
import { generateRandomString } from "better-auth/crypto";

const SLUG_SUFFIX_LENGTH = 6;
const WHITESPACE = /\s+/;
const COMBINING_MARKS = /[\u0300-\u036f]/g;
const NON_SLUG_CHARACTERS = /[^a-z0-9]+/g;
const EDGE_DASHES = /^-+|-+$/g;

function workspaceName(user: { email: string; name: string }): string {
	const [firstWord] = user.name.trim().split(WHITESPACE);
	return `${firstWord || user.email.split("@")[0]}'s workspace`;
}

/** Lower-case ASCII plus 6 random letters, so two users with the same name never collide. */
function workspaceSlug(name: string): string {
	const ascii = name
		.normalize("NFKD")
		.replace(COMBINING_MARKS, "")
		.toLowerCase()
		.replace(NON_SLUG_CHARACTERS, "-")
		.replace(EDGE_DASHES, "");
	return `${ascii || "workspace"}-${generateRandomString(SLUG_SUFFIX_LENGTH, "a-z")}`;
}

/**
 * Returns the ID of the user's oldest workspace. A user with none gets one, with them as owner,
 * through the organization plugin's own create endpoint, so its organization hooks run.
 * ponytail: two first sign-ins at the same instant can create two workspaces; add a lock if that shows up.
 */
export async function ensureFirstWorkspace(userId: string, ctx: GenericEndpointContext): Promise<string> {
	const [oldest] = await ctx.context.adapter.findMany<{ organizationId: string }>({
		model: "member",
		where: [{ field: "userId", value: userId }],
		sortBy: { field: "createdAt", direction: "asc" },
		limit: 1,
	});
	if (oldest) {
		return oldest.organizationId;
	}

	const user = await ctx.context.internalAdapter.findUserById(userId);
	const createOrganization = ctx.context.getPlugin("organization")?.endpoints?.createOrganization;
	if (!(user && createOrganization)) {
		throw new Error("Can't create a first workspace: the user or the organization plugin is missing.");
	}
	const name = workspaceName(user);
	// The same call as `auth.api.createOrganization({ body })` on the server: no headers, so `userId` decides the owner.
	const workspace = (await dispatchAuthEndpoint(createOrganization, {
		body: { name, slug: workspaceSlug(name), userId },
		context: { ...ctx.context, session: null },
	})) as { id: string };
	return workspace.id;
}
