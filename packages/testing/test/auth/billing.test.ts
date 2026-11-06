import { createAuthOptions } from "@openlangen/auth";
import { expect, it } from "vitest";
import { getTestAuth, getTestDb } from "../../src";

it("runs without Polar credentials: the checkout endpoint isn't mounted", async () => {
	const response = await getTestAuth().handler(
		new Request(new URL("/api/auth/checkout", process.env.BETTER_AUTH_URL), {
			method: "POST",
			headers: { "content-type": "application/json", origin: process.env.BETTER_AUTH_URL ?? "" },
			body: JSON.stringify({ slug: "pro" }),
		})
	);

	expect(response.status).toBe(404);
});

it.each([
	["POLAR_ACCESS_TOKEN", { POLAR_SUCCESS_URL: "http://localhost:3001/success" }],
	["POLAR_SUCCESS_URL", { POLAR_ACCESS_TOKEN: "polar_oat_test" }],
])("refuses half a Polar configuration, naming the missing %s", (missing, polarEnv) => {
	const env = { BETTER_AUTH_SECRET: "a".repeat(32), BETTER_AUTH_URL: "http://localhost:3001", ...polarEnv };

	expect(() => createAuthOptions(env, getTestDb())).toThrow(`${missing} is missing`);
});
