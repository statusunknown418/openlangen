import { randomUUID } from "node:crypto";
import { handleRpc } from "@openlangen/api/rpc";
import { createAuthOptions } from "@openlangen/auth";
import { createDb, createPool, type Database } from "@openlangen/db";
import * as authSchema from "@openlangen/db/schema/auth";
import { betterAuth } from "better-auth";
import { testUtils } from "better-auth/plugins";
import { getTableName, isTable } from "drizzle-orm";
import { inject } from "vitest";
import { toJobsDatabaseUrl } from "./global-setup";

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

let jobsTestDb: Database | undefined;

/** Drizzle on this run's database, connected as the restricted `jobs` role. */
export function getJobsTestDb(): Database {
	if (!jobsTestDb) {
		const url = toJobsDatabaseUrl(inject("testDatabaseUrl"));
		jobsTestDb = createDb(createPool({ DATABASE_URL: url, DATABASE_DIRECT: url }));
	}
	return jobsTestDb;
}

/** Better Auth table names derived from `@openlangen/db/schema/auth`. */
export function getBetterAuthTableNames(): string[] {
	return Object.values(authSchema)
		.filter((value) => isTable(value))
		.map((table) => getTableName(table));
}

function createTestAuth() {
	const options = createAuthOptions(
		{
			BETTER_AUTH_SECRET: requireEnv("BETTER_AUTH_SECRET"),
			BETTER_AUTH_URL: requireEnv("BETTER_AUTH_URL"),
			// Fixed, non-secret values: enough to build Google's authorization URL, never to finish it.
			GOOGLE_CLIENT_ID: "openlangen-test.apps.googleusercontent.com",
			GOOGLE_CLIENT_SECRET: "openlangen-test-google-secret",
		},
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

/** The last email code sent to `email`, captured by test-utils instead of going to Resend. */
export async function getSentCode(email: string): Promise<string | undefined> {
	const context = await getTestAuth().$context;
	return context.test.getOTP?.(email.toLowerCase());
}

/** Sends a request to the auth handler the way a browser would: same origin, JSON body. */
export function requestAuth(
	path: string,
	{ body, headers, method = "POST" }: { body?: unknown; headers?: Headers; method?: "GET" | "POST" } = {}
): Promise<Response> {
	const origin = requireEnv("BETTER_AUTH_URL");
	const requestHeaders = new Headers(headers);
	requestHeaders.set("origin", origin);
	if (body !== undefined) {
		requestHeaders.set("content-type", "application/json");
	}
	return getTestAuth().handler(
		new Request(new URL(`/api/auth${path}`, origin), {
			method,
			headers: requestHeaders,
			body: body === undefined ? undefined : JSON.stringify(body),
		})
	);
}

/** Like `requestAuth` for a POST, but throws on a non-2xx answer. */
export async function postToAuth(path: string, body: unknown, headers?: Headers): Promise<Response> {
	const response = await requestAuth(path, { body, headers });
	if (!response.ok) {
		throw new Error(`POST /api/auth${path} answered ${response.status}: ${await response.text()}`);
	}
	return response;
}

/** The `cookie` header a browser would send back after `response`. */
export function cookiesFrom(response: Response): Headers {
	const cookie = response.headers
		.getSetCookie()
		.map((setCookie) => setCookie.split(";", 1)[0])
		.join("; ");
	return new Headers({ cookie });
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
	/** The workspace sign-in created, owned by the user. */
	workspace: TestWorkspace;
}

/** Signs up a new user with a unique email through the email-code endpoints, as a browser would. */
export async function createSignedInUser(overrides: { email?: string; name?: string } = {}): Promise<SignedInUser> {
	const email = overrides.email ?? `user-${randomUUID()}@example.test`;
	await postToAuth("/email-otp/send-verification-otp", { email, type: "sign-in" });
	const otp = await getSentCode(email);
	if (!otp) {
		throw new Error(`No email code was captured for ${email}.`);
	}
	const response = await postToAuth("/sign-in/email-otp", { email, otp, name: overrides.name ?? "Test User" });
	const { user } = (await response.json()) as { user: TestUser };
	const membership = await getTestDb().query.member.findFirst({
		where: { userId: user.id },
		with: { organization: true },
	});
	if (!membership?.organization) {
		throw new Error("Sign-in created no workspace for the new user.");
	}
	const { id, name, slug } = membership.organization;
	return { user, headers: cookiesFrom(response), workspace: { id, name, slug } };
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

export async function addTestMember(workspaceId: string, role: "owner" | "admin" | "member") {
	const { user, headers } = await createSignedInUser();
	const member = await getTestAuth().api.addMember({ body: { organizationId: workspaceId, userId: user.id, role } });
	return { user, headers, member };
}

export async function requestRpc(path: string, input: unknown, headers: Headers): Promise<Response> {
	const auth = getTestAuth();
	const request = new Request(new URL(`/api/rpc/${path}`, requireEnv("BETTER_AUTH_URL")), {
		method: "POST",
		headers: new Headers([...headers, ["content-type", "application/json"]]),
		body: JSON.stringify({ json: input }),
	});
	return await handleRpc(request, { auth, db: getTestDb(), session: await auth.api.getSession({ headers }) });
}

export async function createTestApiKey({
	workspace,
	headers,
	access,
}: {
	workspace: TestWorkspace;
	headers: Headers;
	access: "read" | "read_and_move";
}): Promise<{ id: string; secret: string }> {
	const response = await requestRpc("apiKeys/create", { workspaceId: workspace.id, name: "Test key", access }, headers);
	if (!response.ok) {
		throw new Error(`Creating test API key failed (${response.status}): ${await response.text()}`);
	}
	const {
		json: { id, secret },
	} = (await response.json()) as { json: { id: string; secret: string } };
	return { id, secret };
}
