import { expect, it } from "vitest";
import { formatMoney, formatStageTotals } from "../src/lib/money";

it("formats minor units using the currency's resolved fraction digits and requested locale", () => {
	expect(formatMoney(1_200_000, "USD", "en-US")).toBe("$12,000.00");
	expect(formatMoney(300_000, "EUR", "de-DE")).toBe("3.000,00\u00A0€");
	// Zero-decimal currency (JPY) does not divide by 100.
	expect(formatMoney(5000, "JPY", "en-US")).toBe("¥5,000");
});

it("sums stage totals per currency without conversion", () => {
	const deals = [
		{ amount: 450_000, currency: "USD" },
		{ amount: 240_000, currency: "EUR" },
		{ amount: 100_000, currency: "USD" },
	];
	expect(formatStageTotals(deals, "en-US", "USD")).toBe("$5,500.00 · €2,400.00");
	expect(formatStageTotals([], "en-US", "USD")).toBe("");
});
