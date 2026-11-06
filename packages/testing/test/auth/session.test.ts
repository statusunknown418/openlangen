import { isId } from "@openlangen/id";
import { expect, it } from "vitest";
import { createSignedInUser, getTestAuth } from "../../src";

it("signs the new user in: get-session answers with the same usr_ user", async () => {
	const { user, headers } = await createSignedInUser();

	const response = await getTestAuth().handler(
		new Request(new URL("/api/auth/get-session", process.env.BETTER_AUTH_URL), { headers })
	);

	expect(response.status).toBe(200);
	const body = (await response.json()) as { user: { id: string } };
	expect(body.user.id).toBe(user.id);
	expect(isId("user", body.user.id)).toBe(true);
});
