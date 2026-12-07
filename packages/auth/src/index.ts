import { apiKey } from "@better-auth/api-key";
import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { passkey } from "@better-auth/passkey";
import { ensureIncludedGrant, seedWorkspace } from "@openlangen/core";
import type { Database } from "@openlangen/db";
import * as schema from "@openlangen/db/schema/auth";
import { type IdModel, newId } from "@openlangen/id";
import { checkout, polar, portal, usage } from "@polar-sh/better-auth";
// Lets the emitted declarations name the passkey plugin's WebAuthn types.
import type {} from "@simplewebauthn/server";
import { waitUntil } from "@vercel/functions";
import { type BetterAuthOptions, betterAuth, type GenericEndpointContext } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { generateRandomString } from "better-auth/crypto";
import { emailOTP } from "better-auth/plugins/email-otp";
import { jwt } from "better-auth/plugins/jwt";
import { organization } from "better-auth/plugins/organization";
import { username } from "better-auth/plugins/username";
import { tanstackStartCookies } from "better-auth/tanstack-start";
import { ac, roles } from "./access";
import { type AuthEmailConfig, sendAuthEmail } from "./email";
import { ensureFirstWorkspace } from "./first-workspace";
import { createPolarClient } from "./lib/payments";

export interface AuthConfig {
	/** Resend is used only when both are set; otherwise codes go nowhere (or to the dev console). */
	AUTH_EMAIL_FROM?: string;
	BETTER_AUTH_SECRET: string;
	BETTER_AUTH_URL: string;
	/** Google sign-in is mounted only when both are set. */
	GOOGLE_CLIENT_ID?: string;
	GOOGLE_CLIENT_SECRET?: string;
	POLAR_ACCESS_TOKEN?: string;
	POLAR_SUCCESS_URL?: string;
	RESEND_API_KEY?: string;
}

// Password auth is off. Workspace keys are minted only by apiKeys.create and cannot be deleted.
const DISABLED_PATHS = [
	"/api-key/create",
	"/api-key/delete",
	"/sign-in/email",
	"/sign-up/email",
	"/sign-in/username",
	"/change-password",
	"/verify-password",
	"/request-password-reset",
	"/reset-password",
	"/email-otp/request-password-reset",
	"/email-otp/reset-password",
	"/forget-password/email-otp",
];

const SEND_CODE_PATH = "/email-otp/send-verification-otp";
const SIGN_IN_WITH_CODE_PATH = "/sign-in/email-otp";

const beforeRequest = createAuthMiddleware(async (ctx) => {
	// The plugin allows HTTP clients to replace metadata, including the immutable creator ID.
	if (
		ctx.request &&
		ctx.path === "/api-key/update" &&
		Object.keys(ctx.body ?? {}).some((field) => !["configId", "keyId", "enabled"].includes(field))
	) {
		throw new APIError("BAD_REQUEST", { message: "Only the enabled state can be changed." });
	}
	// Unknown usernames get the same answer as an unknown email or a wrong code.
	if (ctx.path !== SEND_CODE_PATH && ctx.path !== SIGN_IN_WITH_CODE_PATH) {
		return;
	}
	const identifier: unknown = ctx.body?.email;
	if (typeof identifier !== "string" || identifier.trim() === "" || identifier.includes("@")) {
		return;
	}
	const user = await ctx.context.adapter.findOne<{ email: string }>({
		model: "user",
		where: [{ field: "username", value: identifier.trim().toLowerCase() }],
	});
	if (user) {
		return { context: { body: { ...ctx.body, email: user.email } } };
	}
	if (ctx.path === SEND_CODE_PATH) {
		return ctx.json({ success: true });
	}
	throw new APIError("BAD_REQUEST", { message: "Invalid OTP", code: "INVALID_OTP" });
});

const USERNAME_TAG_DIGITS = 4;
// The username plugin's default 30-character maximum, minus the `#0000` tag.
const USERNAME_BASE_LENGTH = 30 - 1 - USERNAME_TAG_DIGITS;
const USERNAME_CANDIDATES = 5;
const NON_USERNAME_CHARACTERS = /[^a-z0-9_.]/g;
/** The plugin's default characters plus `#`, so a prefilled username can be saved again unchanged. */
const USERNAME_PATTERN = /^[a-zA-Z0-9_.#]+$/;

/**
 * `<email name>#<4 digits>`, e.g. `ann.lee#0427`, so every user can sign in by username from the start.
 * Draws 5 tags and keeps the first one nobody holds; with all 5 taken the user starts without one.
 * ponytail: two sign-ups drawing the same username at the same instant hit the unique index; retry if that shows up.
 */
async function prefilledUsername(email: string, ctx: GenericEndpointContext): Promise<string | undefined> {
	const base =
		email.split("@")[0]?.toLowerCase().replace(NON_USERNAME_CHARACTERS, "").slice(0, USERNAME_BASE_LENGTH) || "user";
	const candidates = Array.from(
		{ length: USERNAME_CANDIDATES },
		() => `${base}#${generateRandomString(USERNAME_TAG_DIGITS, "0-9")}`
	);
	const taken = await ctx.context.adapter.findMany<{ username: string }>({
		model: "user",
		where: [{ field: "username", operator: "in", value: candidates }],
	});
	const takenUsernames = new Set(taken.map((user) => user.username));
	return candidates.find((candidate) => !takenUsernames.has(candidate));
}

function emailConfigOf({ RESEND_API_KEY, AUTH_EMAIL_FROM }: AuthConfig): AuthEmailConfig | undefined {
	return RESEND_API_KEY && AUTH_EMAIL_FROM ? { RESEND_API_KEY, AUTH_EMAIL_FROM } : undefined;
}

function socialProvidersOf({ GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET }: AuthConfig) {
	// Default scopes only (openid email profile); Gmail and Calendar wait for a mailbox to connect (ADR 0009).
	return GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
		? { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET } }
		: {};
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
	const emailConfig = emailConfigOf(env);
	const appUrl = new URL(env.BETTER_AUTH_URL);
	return {
		advanced: {
			database: {
				// Every Better Auth row gets `<prefix>_<cuid2>`; a model with no prefix throws.
				generateId: ({ model }) => newId(model as IdModel),
			},
			// Sends return before the email goes out, so a known address takes no longer than an unknown one.
			backgroundTasks: { handler: waitUntil },
		},
		database: drizzleAdapter(database, {
			provider: "pg",
			schema,
		}),
		trustedOrigins: [env.BETTER_AUTH_URL],
		emailAndPassword: { enabled: false },
		disabledPaths: DISABLED_PATHS,
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		session: {
			cookieCache: {
				enabled: true,
				maxAge: 60 * 60 * 24 * 1, // 1 day
			},
		},
		// In-memory limits don't hold across serverless instances.
		rateLimit: {
			storage: "database",
			customRules: { "/is-username-available": { window: 60, max: 10 } },
		},
		socialProviders: socialProvidersOf(env),
		hooks: { before: beforeRequest },
		databaseHooks: {
			user: {
				create: {
					// Runs after the username plugin's own create hook, so it sets the final lowercase and display usernames.
					before: async (user, ctx) => {
						const prefilled = ctx ? await prefilledUsername(user.email, ctx) : undefined;
						if (!prefilled) {
							return;
						}
						return { data: { ...user, username: prefilled, displayUsername: prefilled } };
					},
				},
			},
			session: {
				create: {
					// Every sign-in, whatever the method: a user with no workspace gets one, and it becomes the active one.
					before: async (session, ctx) => {
						// Only sessions created outside an endpoint (none in the app today) have no context.
						if (!ctx) {
							return;
						}
						const activeOrganizationId = await ensureFirstWorkspace(session.userId, ctx);
						return { data: { ...session, activeOrganizationId } };
					},
				},
			},
		},
		plugins: [
			...billingPlugins(env),
			organization({
				ac,
				roles,
				dynamicAccessControl: { enabled: true },
				schema: {
					organization: {
						// A workspace setting that only server code changes, never Better Auth's endpoints.
						additionalFields: {
							defaultCurrency: { type: "string", required: true, defaultValue: "USD", input: false },
						},
					},
				},
				organizationHooks: {
					afterCreateOrganization: async ({ organization: workspace }) => {
						await database.transaction(async (tx) => {
							await seedWorkspace(tx, workspace.id);
							await ensureIncludedGrant(tx, workspace.id);
						});
					},
				},
			}),
			apiKey({
				configId: "workspace",
				references: "organization",
				defaultPrefix: "olk_",
				enableMetadata: true,
				requireName: true,
				startingCharactersConfig: { charactersLength: 10 },
				rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 120 },
			}),
			emailOTP({
				async sendVerificationOTP({ email, otp, type }) {
					// Email verification and password reset don't exist, so only sign-in codes go out.
					if (type !== "sign-in") {
						return;
					}
					await sendAuthEmail(emailConfig, {
						to: email,
						subject: `Your openlangen code: ${otp}`,
						text: `Your openlangen code is ${otp}. It expires in 5 minutes.`,
						html: `<p>Your openlangen code is <strong>${otp}</strong>.</p><p>It expires in 5 minutes.</p>`,
						devLine: `Email code for ${email}: ${otp}`,
					});
				},
			}),
			username({ usernameValidator: (name) => USERNAME_PATTERN.test(name) }),
			// Always explicit: the plugin's defaults fall back to "localhost" or the request's Origin.
			// Each Vercel preview has its own BETTER_AUTH_URL, so its passkeys work nowhere else.
			passkey({ rpID: appUrl.hostname, rpName: "openlangen", origin: appUrl.origin }),
			jwt({
				jwt: {
					expirationTime: "5m",
					definePayload: ({ user }) => ({ sub: user.id }),
				},
				disableSettingJwtHeader: true,
			}),
			tanstackStartCookies(),
		],
	} satisfies BetterAuthOptions;
}

export function createAuth(env: AuthConfig, database: Database) {
	return betterAuth(createAuthOptions(env, database));
}

export type Auth = ReturnType<typeof createAuth>;
export type Session = Auth["$Infer"]["Session"];
