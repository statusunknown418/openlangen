import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { createSignedInUser, getTestDb, requestAuth } from "../../src";

it.each([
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
])("answers 404 on the password path %s", async (path) => {
	const { headers } = await createSignedInUser();

	const response = await requestAuth(path, {
		body: { email: "someone@example.test", password: "password-123456", newPassword: "password-654321" },
		headers,
	});

	expect(response.status).toBe(404);
});

it("creates no user through password sign-up", async () => {
	const email = `password-${randomUUID()}@example.test`;

	await requestAuth("/sign-up/email", { body: { email, password: "password-123456", name: "Pat" } });

	expect(await getTestDb().query.user.findFirst({ where: { email } })).toBeUndefined();
});

it("asks Google only for openid, email and profile", async () => {
	const response = await requestAuth("/sign-in/social", { body: { provider: "google", callbackURL: "/" } });

	expect(response.status).toBe(200);
	const { url }: { url: string } = JSON.parse(await response.text());
	const authorization = new URL(url);
	expect(authorization.hostname).toBe("accounts.google.com");
	expect(new Set(authorization.searchParams.get("scope")?.split(" "))).toEqual(new Set(["openid", "email", "profile"]));
});

it("offers passkey registration only to a signed-in user, bound to the app's host", async () => {
	const signedOut = await requestAuth("/passkey/generate-register-options", { method: "GET" });
	expect(signedOut.status).toBe(401);

	const { headers } = await createSignedInUser();
	const signedIn = await requestAuth("/passkey/generate-register-options", { method: "GET", headers });

	expect(signedIn.status).toBe(200);
	// BETTER_AUTH_URL is http://localhost:3001 in apps/web/.env.test.
	expect(await signedIn.json()).toMatchObject({ rp: { id: "localhost", name: "openlangen" } });
});
