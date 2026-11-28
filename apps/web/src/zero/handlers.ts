import type { Auth } from "@openlangen/auth";
import type { Database } from "@openlangen/db";
import { mustGetMutator, mustGetQuery } from "@rocicorp/zero";
import { ApplicationError, handleMutateRequest, handleQueryRequest, isApplicationError } from "@rocicorp/zero/server";
import { zeroDrizzle } from "@rocicorp/zero/server/adapters/drizzle";
import { queries } from "./queries";
import { schema } from "./schema";
import { serverMutators } from "./server-mutators";

export interface ZeroLog {
	set: (fields: Record<string, unknown>) => void;
}

export interface ZeroTokenResponse {
	expiresAt: number;
	token: string;
}

const ZERO_TOKEN_TTL_SECONDS = 5 * 60;
const BEARER_HEADER = /^Bearer\s+(\S+)$/i;

export async function signZeroToken(
	auth: { api: Pick<Auth["api"], "signJWT"> },
	userId: string
): Promise<ZeroTokenResponse> {
	const nowSeconds = Math.floor(Date.now() / 1000);
	const exp = nowSeconds + ZERO_TOKEN_TTL_SECONDS;
	const { token } = await auth.api.signJWT({
		body: {
			payload: {
				sub: userId,
				iat: nowSeconds,
				exp,
			},
		},
	});
	return { token, expiresAt: exp * 1000 };
}

export async function verifyZeroToken(
	auth: { api: Pick<Auth["api"], "verifyJWT"> },
	expectedAudience: string,
	request: Request
): Promise<string | null> {
	const header = request.headers.get("authorization");
	if (!header) {
		return null;
	}
	const match = BEARER_HEADER.exec(header);
	const token = match?.[1];
	if (!token) {
		return null;
	}
	const { payload } = await auth.api.verifyJWT({ body: { token } });
	if (!payload || typeof payload.sub !== "string" || payload.sub.length === 0) {
		return null;
	}
	// Reject MCP access tokens (which carry `azp` and/or a different audience).
	if ("azp" in payload && payload.azp !== undefined) {
		return null;
	}
	if (payload.aud !== expectedAudience || payload.iss !== expectedAudience) {
		return null;
	}
	return payload.sub;
}

function noStoreJson(body: unknown, status = 200): Response {
	return Response.json(body, {
		status,
		headers: { "Cache-Control": "no-store" },
	});
}

export function createZeroTokenHandler({ auth }: { auth: { api: Pick<Auth["api"], "getSession" | "signJWT"> } }) {
	return async (request: Request, log?: ZeroLog): Promise<Response> => {
		const started = performance.now();
		// Always bypass the 1-day cookie cache so revoked sessions fail at the next mint.
		const session = await auth.api.getSession({
			headers: request.headers,
			query: { disableCookieCache: true },
		});
		if (!session) {
			log?.set({ route: "/api/zero/token", outcome: "refused", status: 401, durationMs: performance.now() - started });
			return noStoreJson({ error: "Unauthorized" }, 401);
		}
		const minted = await signZeroToken(auth, session.user.id);
		log?.set({
			route: "/api/zero/token",
			user: { id: session.user.id },
			actorKind: "member",
			outcome: "ok",
			status: 200,
			durationMs: performance.now() - started,
		});
		return noStoreJson(minted);
	};
}

export function createZeroQueryHandler({
	auth,
	expectedAudience,
}: {
	auth: { api: Pick<Auth["api"], "verifyJWT"> };
	expectedAudience: string;
}) {
	return async (request: Request, log?: ZeroLog): Promise<Response> => {
		const started = performance.now();
		const userId = await verifyZeroToken(auth, expectedAudience, request);
		if (!userId) {
			log?.set({ route: "/api/zero/query", outcome: "refused", status: 401, durationMs: performance.now() - started });
			return noStoreJson({ error: "Unauthorized" }, 401);
		}
		const queryNames: string[] = [];
		let outcome: "ok" | "refused" | "error" = "ok";
		try {
			const response = await handleQueryRequest({
				handler: (name, args) => {
					queryNames.push(name);
					const query = mustGetQuery(queries, name);
					return query.fn({ args, ctx: { userId } });
				},
				schema,
				request,
				userID: userId,
			});
			if ("kind" in response && response.kind === "TransformFailed") {
				outcome = "error";
			} else if (
				"kind" in response &&
				response.kind === "QueryResponse" &&
				response.queries.some((entry) => "error" in entry)
			) {
				outcome = "refused";
			}
			return noStoreJson(response);
		} catch (error) {
			outcome = "error";
			if (error instanceof Error) {
				log?.set({ error: { name: error.name, message: error.message } });
			}
			throw error;
		} finally {
			log?.set({
				route: "/api/zero/query",
				user: { id: userId },
				actorKind: "member",
				queryNames,
				outcome,
				durationMs: performance.now() - started,
			});
		}
	};
}

export function createZeroMutateHandler({
	auth,
	db,
	expectedAudience,
}: {
	auth: { api: Pick<Auth["api"], "verifyJWT"> };
	db: Database;
	expectedAudience: string;
}) {
	const dbProvider = zeroDrizzle(schema, db);

	return async (request: Request, log?: ZeroLog): Promise<Response> => {
		const started = performance.now();
		const userId = await verifyZeroToken(auth, expectedAudience, request);
		if (!userId) {
			log?.set({ route: "/api/zero/mutate", outcome: "refused", status: 401, durationMs: performance.now() - started });
			return noStoreJson({ error: "Unauthorized" }, 401);
		}
		const mutatorNames: string[] = [];
		let coreMs = 0;
		let outcome: "ok" | "refused" | "error" = "ok";
		try {
			const response = await handleMutateRequest({
				dbProvider,
				request,
				userID: userId,
				handler: (transact, mutation) => {
					mutatorNames.push(mutation.name);
					return transact(async (tx, name, args) => {
						try {
							const mutator = mustGetMutator(serverMutators, name);
							return await mutator.fn({
								args,
								tx,
								ctx: {
									userId,
									onCoreDuration: (ms) => {
										coreMs += ms;
									},
									onOutcome: (mutOutcome, cause) => {
										if (mutOutcome === "error") {
											outcome = "error";
											if (cause instanceof Error) {
												log?.set({ error: { name: cause.name, message: cause.message } });
											}
										} else if (mutOutcome === "refused" && outcome !== "error") {
											outcome = "refused";
										}
									},
								},
							});
						} catch (error) {
							if (isApplicationError(error)) {
								throw error;
							}
							outcome = "error";
							if (error instanceof Error) {
								log?.set({ error: { name: error.name, message: error.message } });
							}
							throw new ApplicationError("Couldn't save your change. Try again.", { cause: error });
						}
					});
				},
			});
			return noStoreJson(response);
		} finally {
			log?.set({
				route: "/api/zero/mutate",
				user: { id: userId },
				actorKind: "member",
				mutatorNames,
				outcome,
				coreMs,
				durationMs: performance.now() - started,
			});
		}
	};
}
