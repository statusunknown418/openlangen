import { randomUUID } from "node:crypto";
import { getTestAuth, getTestDb } from "@openlangen/testing";
import { mustGetQuery } from "@rocicorp/zero";
import { zeroDrizzle } from "@rocicorp/zero/server/adapters/drizzle";
import {
	createZeroMutateHandler,
	createZeroQueryHandler,
	createZeroTokenHandler,
	verifyZeroToken,
} from "../src/zero/handlers";
import { queries } from "../src/zero/queries";
import { schema } from "../src/zero/schema";

const TEST_ORIGIN = process.env.BETTER_AUTH_URL ?? "http://localhost:3001";

let tokenHandler: ReturnType<typeof createZeroTokenHandler> | undefined;
let queryHandler: ReturnType<typeof createZeroQueryHandler> | undefined;
let mutateHandler: ReturnType<typeof createZeroMutateHandler> | undefined;

function getTokenHandler() {
	tokenHandler ??= createZeroTokenHandler({ auth: getTestAuth() });
	return tokenHandler;
}

function getQueryHandler() {
	queryHandler ??= createZeroQueryHandler({ auth: getTestAuth(), expectedAudience: TEST_ORIGIN });
	return queryHandler;
}

function getMutateHandler() {
	mutateHandler ??= createZeroMutateHandler({ auth: getTestAuth(), db: getTestDb(), expectedAudience: TEST_ORIGIN });
	return mutateHandler;
}

export function requestZeroToken(headers?: Headers): Promise<Response> {
	return getTokenHandler()(
		new Request(`${TEST_ORIGIN}/api/zero/token`, {
			method: "GET",
			headers: new Headers(headers),
		})
	);
}

export async function mintZeroToken(headers: Headers): Promise<{ token: string; expiresAt: number }> {
	const response = await requestZeroToken(headers);
	if (!response.ok) {
		throw new Error(`GET /api/zero/token answered ${response.status}: ${await response.text()}`);
	}
	return (await response.json()) as { token: string; expiresAt: number };
}

export interface ZeroMutationInput {
	args: unknown;
	name: string;
}

const clientCounters = new Map<string, number>();

export function zeroPush(
	token: string | null,
	mutations: ZeroMutationInput[],
	options: { clientGroupID?: string; clientID?: string } = {}
): Promise<Response> {
	const clientGroupID = options.clientGroupID ?? `cg_${randomUUID()}`;
	const clientID = options.clientID ?? `c_${randomUUID()}`;
	const now = Date.now();
	const headers = new Headers({ "content-type": "application/json" });
	if (token !== null) {
		headers.set("authorization", `Bearer ${token}`);
	}
	const wireMutations = mutations.map((mutation) => {
		const nextId = (clientCounters.get(clientID) ?? 0) + 1;
		clientCounters.set(clientID, nextId);
		return {
			type: "custom",
			id: nextId,
			clientID,
			name: mutation.name,
			args: [mutation.args],
			timestamp: now,
		};
	});
	return getMutateHandler()(
		new Request(`${TEST_ORIGIN}/api/zero/mutate?schema=zero_0&appID=zero`, {
			method: "POST",
			headers,
			body: JSON.stringify({
				clientGroupID,
				mutations: wireMutations,
				pushVersion: 1,
				timestamp: now,
				requestID: `req_${randomUUID()}`,
			}),
		})
	);
}

export interface ZeroQueryInput {
	args: unknown;
	id?: string;
	name: string;
}

export function zeroQuery(token: string | null, list: ZeroQueryInput[]): Promise<Response> {
	const headers = new Headers({ "content-type": "application/json" });
	if (token !== null) {
		headers.set("authorization", `Bearer ${token}`);
	}
	const payload = [
		"transform",
		list.map((q, index) => ({
			id: q.id ?? `q_${index}`,
			name: q.name,
			args: [q.args],
		})),
	];
	return getQueryHandler()(
		new Request(`${TEST_ORIGIN}/api/zero/query?schema=zero_0&appID=zero`, {
			method: "POST",
			headers,
			body: JSON.stringify(payload),
		})
	);
}

export async function runSyncedQuery<T = unknown>(token: string, name: string, args: unknown): Promise<T> {
	const response = await zeroQuery(token, [{ id: "q_0", name, args }]);
	if (response.status !== 200) {
		throw new Error(`POST /api/zero/query answered ${response.status}: ${await response.text()}`);
	}
	const body = (await response.json()) as {
		kind?: string;
		queries?: { error?: string; message?: string }[];
	};
	if (body.kind !== "QueryResponse" || !body.queries?.length || body.queries.some((q) => "error" in q)) {
		throw new Error(`Synced query "${name}" failed transform: ${JSON.stringify(body)}`);
	}
	const userId = await verifyZeroToken(
		getTestAuth(),
		TEST_ORIGIN,
		new Request(`${TEST_ORIGIN}/api/zero/query`, {
			headers: { authorization: `Bearer ${token}` },
		})
	);
	if (!userId) {
		throw new Error("Token verification failed inside runSyncedQuery");
	}
	const queryDef = mustGetQuery(queries, name);
	const query = queryDef.fn({ args: args as never, ctx: { userId } });
	const dbProvider = zeroDrizzle(schema, getTestDb());
	return (await dbProvider.transaction((tx) => tx.run(query as Parameters<typeof tx.run>[0]))) as T;
}
