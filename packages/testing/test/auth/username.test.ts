import { randomUUID } from "node:crypto";
import { expect, it } from "vitest";
import { createSignedInUser, getSentCode, getTestDb, requestAuth } from "../../src";

function uniqueUsername() {
	return `Ann_${randomUUID().slice(0, 8)}`;
}

async function setUsername(headers: Headers, username: string) {
	return await requestAuth("/update-user", { body: { username }, headers });
}

async function sendCode(email: string) {
	return await requestAuth("/email-otp/send-verification-otp", { body: { email, type: "sign-in" } });
}

async function signInWithCode(email: string, otp: string | undefined) {
	return await requestAuth("/sign-in/email-otp", { body: { email, otp } });
}

it("sends the code for a username to the user's email, in any case, without revealing the email", async () => {
	const { user, headers } = await createSignedInUser();
	const username = uniqueUsername();
	expect((await setUsername(headers, username)).status).toBe(200);
	const before = await getSentCode(user.email);

	const send = await sendCode(`  ${username.toUpperCase()} `);

	expect(send.status).toBe(200);
	expect(await send.text()).not.toContain(user.email);
	const code = await getSentCode(user.email);
	expect(code).toBeDefined();
	expect(code).not.toBe(before);

	const signIn = await signInWithCode(username, code);
	expect(signIn.status).toBe(200);
	expect(await signIn.json()).toMatchObject({ user: { id: user.id } });
});

it("answers an unknown username exactly like a known email or a wrong code", async () => {
	const { user } = await createSignedInUser();
	const unknown = uniqueUsername();

	const knownSend = await sendCode(user.email);
	const unknownSend = await sendCode(unknown);
	expect(unknownSend.status).toBe(knownSend.status);
	expect(await unknownSend.json()).toEqual(await knownSend.json());
	expect(await getSentCode(unknown)).toBeUndefined();

	const code = await getSentCode(user.email);
	const wrongCode = code === "000000" ? "111111" : "000000";
	const knownWrongCode = await signInWithCode(user.email, wrongCode);
	const unknownSignIn = await signInWithCode(unknown, wrongCode);
	expect(unknownSignIn.status).toBe(400);
	expect(unknownSignIn.status).toBe(knownWrongCode.status);
	expect(await unknownSignIn.json()).toEqual(await knownWrongCode.json());
});

it("refuses a username another user holds, leaving the user's username unchanged", async () => {
	const holder = await createSignedInUser();
	const other = await createSignedInUser();
	const username = uniqueUsername();
	expect((await setUsername(holder.headers, username)).status).toBe(200);
	const usernameOfOther = async () =>
		(await getTestDb().query.user.findFirst({ where: { id: other.user.id } }))?.username;
	const before = await usernameOfOther();

	const taken = await setUsername(other.headers, username.toLowerCase());

	expect(taken.status).toBe(400);
	expect(await taken.json()).toMatchObject({ code: "USERNAME_IS_ALREADY_TAKEN" });
	expect(await usernameOfOther()).toBe(before);
});

it.each([
	["lowercases it and drops characters a username can't hold", "Ann.Lee+", /^ann\.lee[0-9a-f]{8}#[0-9]{4}$/],
	["cuts a long email name so the username fits 30 characters", "x".repeat(40), /^x{25}#[0-9]{4}$/],
])("gives a new user `<email name>#<4 digits>` as username: %s", async (_, emailName, expected) => {
	const { user } = await createSignedInUser({ email: `${emailName}${randomUUID().slice(0, 8)}@example.test` });
	const stored = await getTestDb().query.user.findFirst({ where: { id: user.id } });

	expect(stored?.username).toMatch(expected);
	expect(stored?.displayUsername).toBe(stored?.username);
});

it("signs in with the prefilled username, and saves it back unchanged", async () => {
	const { user, headers } = await createSignedInUser();
	const stored = await getTestDb().query.user.findFirst({ where: { id: user.id } });
	const prefilled = stored?.username ?? "";
	const before = await getSentCode(user.email);

	expect((await sendCode(prefilled)).status).toBe(200);
	const code = await getSentCode(user.email);
	expect(code).not.toBe(before);
	expect((await signInWithCode(prefilled, code)).status).toBe(200);

	expect((await setUsername(headers, prefilled)).status).toBe(200);
});
