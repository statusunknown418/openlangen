import { randomUUID } from "node:crypto";
import { createAuthOptions } from "@openlangen/auth";
import { createDb, createPool, type Database } from "@openlangen/db";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { inject } from "vitest";

function requireEnv(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`${name} is not set. Run tests with \`bun run test\`, which loads apps/web/.env.test.`);
	}
	return value;
}

let testDb: Database | undefined;

/** Drizzle on this run's database, created and migrated by the global setup. */
export function getTestDb(): Database {
	if (!testDb) {
		const url = inject("testDatabaseUrl");
		testDb = createDb(createPool({ DATABASE_URL: url, DATABASE_DIRECT: url }));
	}
	return testDb;
}

function createTestAuth() {
	const options = createAuthOptions(
		{ BETTER_AUTH_SECRET: requireEnv("BETTER_AUTH_SECRET"), BETTER_AUTH_URL: requireEnv("BETTER_AUTH_URL") },
		getTestDb()
	);
	// test-utils lives only here, so production can never expose its helpers.
	return betterAuth({ ...options, plugins: [...options.plugins, testUtils({ captureOTP: true })] });
}

let testAuth: ReturnType<typeof createTestAuth> | undefined;

/** The production auth options on the test database, plus Better Auth's test-utils plugin. */
export function getTestAuth() {
	testAuth ??= createTestAuth();
	return testAuth;
}

/** Sends a POST to the auth handler the way a browser would, and throws on a non-2xx answer. */
async function postToAuth(path: string, body: unknown, headers?: Headers): Promise<Response> {
	const origin = requireEnv("BETTER_AUTH_URL");
	const requestHeaders = new Headers(headers);
	requestHeaders.set("content-type", "application/json");
	requestHeaders.set("origin", origin);
	const response = await getTestAuth().handler(
		new Request(new URL(`/api/auth${path}`, origin), {
			method: "POST",
			headers: requestHeaders,
			body: JSON.stringify(body),
		})
	);
	if (!response.ok) {
		throw new Error(`POST /api/auth${path} answered ${response.status}: ${await response.text()}`);
	}
	return response;
}

export interface TestUser {
	email: string;
	id: string;
	name: string;
}

export interface SignedInUser {
	/** Carries the session cookie, ready for the next request. */
	headers: Headers;
	user: TestUser;
}

/** Signs up a new user through Better Auth's handler, with a unique email. */
export async function createSignedInUser(
	overrides: { email?: string; name?: string; password?: string } = {}
): Promise<SignedInUser> {
	const unique = randomUUID();
	const response = await postToAuth("/sign-up/email", {
		name: "Test User",
		email: `user-${unique}@example.test`,
		password: `password-${unique}`,
		...overrides,
	});
	const { user } = (await response.json()) as { user: TestUser };
	const cookie = response.headers
		.getSetCookie()
		.map((setCookie) => setCookie.split(";", 1)[0])
		.join("; ");
	return { user, headers: new Headers({ cookie }) };
}

export interface TestWorkspace {
	id: string;
	name: string;
	slug: string;
}

export interface TestMember {
	id: string;
	organizationId: string;
	role: string;
	userId: string;
}

export interface TestWorkspaceWithOwner {
	/** The creator's member row, with role `owner`. */
	member: TestMember;
	workspace: TestWorkspace;
}

/** Creates a workspace owned by the signed-in user behind `headers`, with a unique name and slug. */
export async function createTestWorkspace(
	headers: Headers,
	overrides: { name?: string; slug?: string } = {}
): Promise<TestWorkspaceWithOwner> {
	const unique = randomUUID();
	const response = await postToAuth(
		"/organization/create",
		{ name: `Workspace ${unique}`, slug: `workspace-${unique}`, ...overrides },
		headers
	);
	const { members, ...workspace } = (await response.json()) as TestWorkspace & { members: TestMember[] };
	const [member] = members;
	if (!member) {
		throw new Error("Better Auth created the workspace without an owner member.");
	}
	return { workspace, member };
}
