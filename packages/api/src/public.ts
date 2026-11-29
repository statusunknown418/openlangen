import type { Auth } from "@openlangen/auth";
import {
	type ApiKeyActor,
	ForbiddenError,
	getPipeline,
	InvalidInputError,
	listDeals,
	moveDealToStage,
	NotFoundError,
	type Transaction,
} from "@openlangen/core";
import type { Database } from "@openlangen/db";
import type { deal as dealTable } from "@openlangen/db/schema/app";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { ORPCError, os, ValidationError } from "@orpc/server";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";
import { z } from "zod";
import { deal, dealId, pipeline, publicErrors, stageId } from "./public-schemas";

interface Dependencies {
	auth: { api: Pick<Auth["api"], "verifyApiKey"> };
	db: Database;
}
interface Metrics {
	apiKeyId?: string;
	coreMs: number;
	route: string;
	workspaceId?: string;
}
interface ApiContext extends Dependencies {
	key: string | null;
	metrics: Metrics;
	responseHeaders: Headers;
}

const rateLimit = z.object({ details: z.object({ tryAgainIn: z.number().nonnegative() }) });
const procedure = os
	.$context<ApiContext>()
	.errors(publicErrors)
	.use(async ({ context, procedure: operation, errors, next }) => {
		context.metrics.route = `/api/v1${operation["~orpc"].route.path}`;
		if (!context.key) {
			throw errors.UNAUTHORIZED();
		}
		const { key, error } = await context.auth.api.verifyApiKey({ body: { key: context.key, configId: "workspace" } });
		if (error?.code === "RATE_LIMITED") {
			// Better Auth 1.7.12 returns details at runtime, but omits it from its endpoint type.
			const { details } = rateLimit.parse(error);
			context.responseHeaders.set("Retry-After", String(Math.ceil(details.tryAgainIn / 1000)));
			throw errors.TOO_MANY_REQUESTS();
		}
		if (!key) {
			throw errors.UNAUTHORIZED();
		}
		const actor: ApiKeyActor = {
			kind: "api_key",
			keyId: key.id,
			workspaceId: key.referenceId,
			grants: key.permissions ?? {},
		};
		context.metrics.apiKeyId = actor.keyId;
		context.metrics.workspaceId = actor.workspaceId;
		return next({ context: { actor } });
	});

async function core<T>(context: ApiContext, call: (tx: Transaction) => Promise<T>) {
	const started = performance.now();
	try {
		return await context.db.transaction(call);
	} finally {
		context.metrics.coreMs = performance.now() - started;
	}
}

function wireDeal(row: typeof dealTable.$inferSelect) {
	const { position: _position, ...rest } = row;
	return { ...rest, createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString() };
}

const publicApiRouter = {
	pipeline: procedure
		.route({ method: "GET", path: "/pipeline", summary: "Read the pipeline and its stages in order" })
		.input(z.strictObject({}))
		.output(pipeline)
		.handler(async ({ context }) => {
			const { actor } = context;
			const found = (await core(context, (tx) => getPipeline(tx, actor, { workspaceId: actor.workspaceId }))).pipeline;
			return { ...found, stages: found.stages.map((s, position) => ({ ...s, position })) };
		}),
	deals: procedure
		.route({ method: "GET", path: "/deals", summary: "List deals, newest update first, optionally filtered by stage" })
		.input(z.strictObject({ stageId: stageId.optional() }))
		.output(z.object({ deals: z.array(deal) }))
		.handler(async ({ context, input }) => {
			const { actor } = context;
			const result = await core(context, (tx) =>
				listDeals(tx, actor, { workspaceId: actor.workspaceId, stageId: input.stageId })
			);
			return { deals: result.deals.map(wireDeal) };
		}),
	move: procedure
		.route({
			method: "POST",
			path: "/deals/{dealId}/stage",
			summary: "Move a deal to a stage in its pipeline",
			inputStructure: "detailed",
		})
		.input(z.object({ params: z.object({ dealId }), query: z.strictObject({}), body: z.strictObject({ stageId }) }))
		.output(deal)
		.handler(async ({ context, input }) => {
			const { actor } = context;
			const result = await core(context, (tx) =>
				moveDealToStage(tx, actor, {
					workspaceId: actor.workspaceId,
					dealId: input.params.dealId,
					stageId: input.body.stageId,
				})
			);
			return wireDeal(result.deal);
		}),
};

function mapError(error: unknown): never {
	if (error instanceof ForbiddenError) {
		throw new ORPCError("FORBIDDEN", { message: error.message, cause: error });
	}
	if (error instanceof NotFoundError) {
		throw new ORPCError("NOT_FOUND", { message: error.message, cause: error });
	}
	if (error instanceof InvalidInputError) {
		throw new ORPCError("UNPROCESSABLE_CONTENT", {
			cause: error,
			message: error.message,
			data: { issues: [{ path: [error.field], message: error.reason }] },
		});
	}
	if (error instanceof ORPCError && error.code === "BAD_REQUEST" && error.cause instanceof ValidationError) {
		throw new ORPCError("UNPROCESSABLE_CONTENT", { message: error.message, data: error.data, cause: error });
	}
	throw error;
}

export function createPublicApiHandler(services: Dependencies) {
	const handler = new OpenAPIHandler(publicApiRouter, {
		interceptors: [
			async ({ next }) => {
				try {
					return await next();
				} catch (error) {
					// Invalid JSON fails in the body decoder before a procedure sees it.
					if (error instanceof SyntaxError) {
						throw new ORPCError("UNPROCESSABLE_CONTENT", {
							cause: error,
							data: { issues: [{ path: ["body"], message: "Invalid JSON" }] },
						});
					}
					return mapError(error);
				}
			},
		],
		plugins: [
			new OpenAPIReferencePlugin({
				docsPath: "/docs",
				specPath: "/openapi.json",
				docsTitle: "openlangen API",
				schemaConverters: [new ZodToJsonSchemaConverter()],
				specGenerateOptions: {
					info: { title: "openlangen API", version: "1" },
					// Relative, so the spec never embeds the deployment origin.
					servers: [{ url: "/api/v1" }],
					components: { securitySchemes: { apiKey: { type: "apiKey", in: "header", name: "x-api-key" } } },
					security: [{ apiKey: [] }],
				},
			}),
		],
	});
	return async (request: Request, log?: { set: (fields: Record<string, unknown>) => void }): Promise<Response> => {
		const started = performance.now();
		const { pathname } = new URL(request.url);
		const metrics: Metrics = {
			route: ["/api/v1/docs", "/api/v1/openapi.json"].includes(pathname) ? pathname : "/api/v1/$",
			coreMs: 0,
		};
		const responseHeaders = new Headers();
		const { response } = await handler.handle(request, {
			prefix: "/api/v1",
			context: { ...services, key: request.headers.get("x-api-key"), metrics, responseHeaders },
		});
		const result = response ?? Response.json(new ORPCError("NOT_FOUND").toJSON(), { status: 404 });
		for (const [name, value] of responseHeaders) {
			result.headers.set(name, value);
		}
		result.headers.set("Cache-Control", "no-store");
		log?.set({ ...metrics, actorKind: "api_key", status: result.status, durationMs: performance.now() - started });
		return result;
	};
}
