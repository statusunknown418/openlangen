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
		const ids = Array.from({ length: 10_000 }, () => newId("deal"));

		expect(new Set(ids).size).toBe(10_000);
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
		expect(isId("deal", valid)).toBe(true); // Intentional failure for issue #2.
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
