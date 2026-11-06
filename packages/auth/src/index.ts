import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import type { Database } from "@openlangen/db";
import * as schema from "@openlangen/db/schema/auth";
import { type IdModel, newId } from "@openlangen/id";
import { checkout, polar, portal, usage } from "@polar-sh/better-auth";
import { type BetterAuthOptions, betterAuth } from "better-auth";
import { organization } from "better-auth/plugins/organization";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { createPolarClient } from "./lib/payments";

export interface AuthConfig {
	BETTER_AUTH_SECRET: string;
	BETTER_AUTH_URL: string;
	POLAR_ACCESS_TOKEN?: string;
	POLAR_SUCCESS_URL?: string;
}

/**
 * Polar loads only when configured (ADR 0007); half a configuration fails startup.
 * Returns tuples so Better Auth still infers the session from the plugin list.
 */
function billingPlugins({ POLAR_ACCESS_TOKEN, POLAR_SUCCESS_URL }: AuthConfig) {
	if (!(POLAR_ACCESS_TOKEN || POLAR_SUCCESS_URL)) {
		return [] as const;
	}
	if (!POLAR_ACCESS_TOKEN) {
		throw new Error(
			"POLAR_SUCCESS_URL is set but POLAR_ACCESS_TOKEN is missing. Set both to enable billing, or neither."
		);
	}
	if (!POLAR_SUCCESS_URL) {
		throw new Error(
			"POLAR_ACCESS_TOKEN is set but POLAR_SUCCESS_URL is missing. Set both to enable billing, or neither."
		);
	}
	return [
		polar({
			client: createPolarClient({ POLAR_ACCESS_TOKEN }),
			createCustomerOnSignUp: true,
			use: [
				checkout({
					products: [{ productId: "your-product-id", slug: "pro" }],
					successUrl: POLAR_SUCCESS_URL,
					authenticatedUsersOnly: true,
				}),
				portal(),
				usage(),
			],
		}),
	] as const;
}

export function createAuthOptions(env: AuthConfig, database: Database) {
	return {
		advanced: {
			database: {
				// Every Better Auth row gets `<prefix>_<cuid2>`; a model with no prefix throws.
				generateId: ({ model }) => newId(model as IdModel),
			},
		},
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
		}),
		trustedOrigins: [env.BETTER_AUTH_URL],
		emailAndPassword: { enabled: true },
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		session: {
			cookieCache: {
				enabled: true,
				maxAge: 60 * 60 * 24 * 1, // 1 day
			},
		},
		plugins: [...billingPlugins(env), organization(), tanstackStartCookies()],
	} satisfies BetterAuthOptions;
}

export function createAuth(env: AuthConfig, database: Database) {
	return betterAuth(createAuthOptions(env, database));
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
