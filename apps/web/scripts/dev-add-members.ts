import { createAuth } from "@openlangen/auth";
import { createDb, createPool } from "@openlangen/db";
import { member, organization, organizationRole, user } from "@openlangen/db/schema/auth";
import { newId } from "@openlangen/id";
import { makeSignature } from "better-auth/crypto";
import { and, eq } from "drizzle-orm";

if (process.env.NODE_ENV === "production") {
	throw new Error("Refusing to run dev-add-members in production.");
}

function parseArgs(argv: string[]) {
	let slug = "";
	let memberEmail = "member@example.test";
	let viewerEmail = "viewer@example.test";
	for (let i = 0; i < argv.length; i += 1) {
		const arg = argv[i];
		if (arg === "--slug" && argv[i + 1]) {
			slug = argv[i + 1] ?? "";
			i += 1;
		} else if (arg === "--member-email" && argv[i + 1]) {
			memberEmail = argv[i + 1] ?? memberEmail;
			i += 1;
		} else if (arg === "--viewer-email" && argv[i + 1]) {
			viewerEmail = argv[i + 1] ?? viewerEmail;
			i += 1;
		} else if (!(arg?.startsWith("-") || slug)) {
			slug = arg ?? "";
		}
	}
	if (!slug) {
		console.error("Usage: bun run dev:add-members <workspace-slug> [--member-email <email>] [--viewer-email <email>]");
		process.exit(1);
	}
	return { slug, memberEmail, viewerEmail };
}

const { slug, memberEmail, viewerEmail } = parseArgs(process.argv.slice(2));
const databaseUrl = process.env.DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:54328/openlangen";
const betterAuthUrl = process.env.BETTER_AUTH_URL || "http://localhost:3001";
const betterAuthSecret = process.env.BETTER_AUTH_SECRET || "openlangen-dev-only-secret-never-use-in-production";

const pool = createPool({ DATABASE_URL: databaseUrl, DATABASE_DIRECT: databaseUrl });
const db = createDb(pool);
const auth = createAuth({ BETTER_AUTH_SECRET: betterAuthSecret, BETTER_AUTH_URL: betterAuthUrl }, db);

async function ensureUser(email: string, name: string) {
	const existing = await db.query.user.findFirst({ where: { email: email.toLowerCase() } });
	if (existing) {
		return existing;
	}
	const [created] = await db
		.insert(user)
		.values({
			id: newId("user"),
			email: email.toLowerCase(),
			name,
			emailVerified: true,
		})
		.returning();
	if (!created) {
		throw new Error(`Failed to create user ${email}`);
	}
	return created;
}

async function ensureViewerRole(workspaceId: string) {
	const existing = await db.query.organizationRole.findFirst({
		where: { organizationId: workspaceId, role: "viewer" },
	});
	if (existing) {
		return existing;
	}
	// Find an owner/admin member to invoke Better Auth's dynamic access control API with a valid session,
	// or create through the server API directly.
	const ownerMember = await db.query.member.findFirst({
		where: { organizationId: workspaceId, role: "owner" },
	});
	if (ownerMember) {
		const authContext = await auth.$context;
		const session = await authContext.internalAdapter.createSession(ownerMember.userId);
		const headers = new Headers();
		const signature = await makeSignature(session.token, authContext.secret);
		headers.set("cookie", `better-auth.session_token=${encodeURIComponent(`${session.token}.${signature}`)}`);
		try {
			await auth.api.createOrgRole({
				headers,
				body: {
					organizationId: workspaceId,
					role: "viewer",
					permission: { deal: ["read"] },
				},
			});
			return;
		} finally {
			await authContext.internalAdapter.deleteSession(session.token);
		}
	}
	await db.insert(organizationRole).values({
		id: newId("organizationRole"),
		organizationId: workspaceId,
		role: "viewer",
		permission: JSON.stringify({ deal: ["read"] }),
	});
}

async function ensureMembership(workspaceId: string, userId: string, role: string) {
	const existing = await db.query.member.findFirst({
		where: { organizationId: workspaceId, userId },
	});
	if (existing) {
		if (existing.role !== role) {
			await db
				.update(member)
				.set({ role })
				.where(and(eq(member.organizationId, workspaceId), eq(member.userId, userId)));
		}
		return;
	}
	await auth.api.addMember({
		body: {
			organizationId: workspaceId,
			userId,
			role: role as "member",
		},
	});
}

try {
	const [workspace] = await db.select().from(organization).where(eq(organization.slug, slug));
	if (!workspace) {
		throw new Error(`Workspace with slug "${slug}" not found.`);
	}

	await ensureViewerRole(workspace.id);
	const plainMember = await ensureUser(memberEmail, "Workspace Member");
	const viewerMember = await ensureUser(viewerEmail, "Workspace Viewer");

	await ensureMembership(workspace.id, plainMember.id, "member");
	await ensureMembership(workspace.id, viewerMember.id, "viewer");

	console.log(`Added members to workspace "${workspace.name}" (${workspace.slug}):`);
	console.log(`  - member (can move deals, cannot rename modules): ${plainMember.email}`);
	console.log(`  - viewer (custom role, deal:read only):           ${viewerMember.email}`);
} finally {
	await pool.end();
}
