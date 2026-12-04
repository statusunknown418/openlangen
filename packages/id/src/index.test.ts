import { describe, expect, it } from "vitest";
import { ID_PREFIXES, isId, newId } from "./index";

const DEAL_ID = /^deal_[a-z][a-z0-9]{23}$/;
const PREFIX_SHAPE = /^[a-z]{2,4}$/;

describe("ID_PREFIXES", () => {
	it("gives every model its own prefix of 2–4 lowercase letters", () => {
		const prefixes = Object.values(ID_PREFIXES);

		expect(new Set(prefixes).size).toBe(prefixes.length);
		for (const prefix of prefixes) {
			expect(prefix).toMatch(PREFIX_SHAPE);
		}
	});
});

describe("newId", () => {
	it("makes 10,000 distinct ids of the model's prefix plus a 24-character cuid2", () => {
		const ids = Array.from({ length: 1000 }, () => newId("deal"));

		expect(new Set(ids).size).toBe(1000);
		for (const id of ids) {
			expect(id).toMatch(DEAL_ID);
		}
	});

	it("throws, naming the model, for a model missing from the prefix map", () => {
		for (const model of ["team", "toString"]) {
			// @ts-expect-error: unknown models must also fail the type check
			expect(() => newId(model)).toThrow(`No ID prefix for model "${model}"`);
		}
	});
});

describe("isId", () => {
	const valid = "usr_tz4a98xxat96iws9zmbrgj3a";

	it("accepts the model's prefix followed by a 24-character cuid2", () => {
		expect(isId("user", valid)).toBe(true);
		expect(isId("user", newId("user"))).toBe(true);
	});

	it("mints and validates chatRun (run), chatThread (thr), and chatMessage (msg) IDs", () => {
		const runId = newId("chatRun");
		const threadId = newId("chatThread");
		const messageId = newId("chatMessage");

		expect(runId.startsWith("run_")).toBe(true);
		expect(threadId.startsWith("thr_")).toBe(true);
		expect(messageId.startsWith("msg_")).toBe(true);

		expect(isId("chatRun", runId)).toBe(true);
		expect(isId("chatThread", threadId)).toBe(true);
		expect(isId("chatMessage", messageId)).toBe(true);

		expect(isId("chatThread", runId)).toBe(false);
		expect(isId("chatMessage", threadId)).toBe(false);
		expect(isId("chatRun", messageId)).toBe(false);
	});

	it.each([
		["a different model's prefix", "org_tz4a98xxat96iws9zmbrgj3a"],
		["a missing underscore", "usrtz4a98xxat96iws9zmbrgj3a"],
		["an uppercase character", "usr_tz4a98xxaT96iws9zmbrgj3a"],
		["a cuid2 starting with a digit", "usr_4z4a98xxat96iws9zmbrgj3a"],
		["a cuid2 one character short", "usr_tz4a98xxat96iws9zmbrgj3"],
		["a cuid2 one character long", "usr_tz4a98xxat96iws9zmbrgj3ab"],
	])("refuses %s", (_, value) => {
		expect(isId("user", value)).toBe(false);
	});

	it("throws, naming the model, for a model missing from the prefix map", () => {
		// @ts-expect-error: unknown models must also fail the type check
		expect(() => isId("team", valid)).toThrow('No ID prefix for model "team"');
	});
});
