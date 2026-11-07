import { randomUUID } from "node:crypto";
import { isId } from "@openlangen/id";
import { expect, it } from "vitest";
import { cookiesFrom, createSignedInUser, getSentCode, getTestDb, requestAuth } from "../../src";

function newEmail() {
	return `founder-${randomUUID()}@example.test`;
}

async function sendCode(email: string) {
	return await requestAuth("/email-otp/send-verification-otp", { body: { email, type: "sign-in" } });
}

async function signInWithCode(email: string, otp: string | undefined) {
	return await requestAuth("/sign-in/email-otp", { body: { email, otp } });
}

async function rowsFor(email: string) {
	return await getTestDb().query.user.findFirst({
		where: { email },
		with: { sessions: true, members: { with: { organization: true } } },
	});
}

it("signs up a new email with the code it was sent, creating an owned workspace", async () => {
	const email = newEmail();

	const send = await sendCode(email);
	expect(send.status).toBe(200);
	expect(await send.json()).toEqual({ success: true });

	const signIn = await signInWithCode(email, await getSentCode(email));
	expect(signIn.status).toBe(200);
	expect(signIn.headers.getSetCookie().some((cookie) => cookie.includes("session_token="))).toBe(true);

	const stored = await rowsFor(email);
	expect(isId("user", stored?.id ?? "")).toBe(true);
	expect(stored).toMatchObject({ email, emailVerified: true, username: null });
	expect(stored?.members).toHaveLength(1);
	const [member] = stored?.members ?? [];
	expect(isId("member", member?.id ?? "")).toBe(true);
	expect(member?.role).toBe("owner");
	expect(isId("organization", member?.organization?.id ?? "")).toBe(true);
	expect(stored?.sessions).toHaveLength(1);
	expect(isId("session", stored?.sessions[0]?.id ?? "")).toBe(true);
	expect(stored?.sessions[0]?.activeOrganizationId).toBe(member?.organizationId);

	const passwords = await getTestDb().query.account.findMany({ where: { password: { isNotNull: true } } });
	expect(passwords).toEqual([]);
});

it("signs a returning user into the same workspace, creating no second one", async () => {
	const { user, workspace } = await createSignedInUser();
	await sendCode(user.email);

	const signIn = await signInWithCode(user.email, await getSentCode(user.email));
	expect(signIn.status).toBe(200);
	expect(await signIn.json()).toMatchObject({ user: { id: user.id } });

	const session = await requestAuth("/get-session", { method: "GET", headers: cookiesFrom(signIn) });
	expect(await session.json()).toMatchObject({ session: { activeOrganizationId: workspace.id } });
	const stored = await rowsFor(user.email);
	expect(stored?.members.map((member) => member.organizationId)).toEqual([workspace.id]);
});

it("refuses a code after 3 wrong tries, even the right one", async () => {
	const email = newEmail();
	await sendCode(email);
	const code = await getSentCode(email);
	const wrongCode = code === "000000" ? "111111" : "000000";

	for (const _ of [1, 2, 3]) {
		// biome-ignore lint/performance/noAwaitInLoops: each try must land after the last one counted.
		const wrong = await signInWithCode(email, wrongCode);
		expect(wrong.status).toBe(400);
		expect(await wrong.json()).toMatchObject({ code: "INVALID_OTP" });
	}
	const right = await signInWithCode(email, code);

	expect(right.status).toBe(403);
	expect(await right.json()).toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
});
