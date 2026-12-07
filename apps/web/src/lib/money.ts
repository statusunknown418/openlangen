export interface MoneyItem {
	amount: number;
	currency: string;
}

export function resolveLocale(locale?: string): string {
	if (locale) {
		return locale;
	}
	if (typeof navigator !== "undefined" && navigator.language) {
		return navigator.language;
	}
	return "en-US";
}

const MICRO_CREDITS_PER_CREDIT = 1_000_000;

export function formatCredits(microCredits: number, locale?: string): string {
	return new Intl.NumberFormat(resolveLocale(locale), {
		style: "currency",
		currency: "USD",
		minimumFractionDigits: 2,
		maximumFractionDigits: 6,
	}).format(microCredits / MICRO_CREDITS_PER_CREDIT);
}

export function formatMoney(amountMinor: number, currency: string, locale?: string): string {
	const formatter = new Intl.NumberFormat(resolveLocale(locale), {
		style: "currency",
		currency,
	});
	const fractionDigits = formatter.resolvedOptions().maximumFractionDigits ?? 2;
	const major = amountMinor / 10 ** fractionDigits;
	return formatter.format(major);
}

export function groupCurrencyTotals(items: readonly MoneyItem[], defaultCurrency?: string): MoneyItem[] {
	const totals = new Map<string, number>();
	for (const item of items) {
		totals.set(item.currency, (totals.get(item.currency) ?? 0) + item.amount);
	}
	return [...totals.entries()]
		.sort(([a], [b]) => {
			if (defaultCurrency) {
				if (a === defaultCurrency) {
					return -1;
				}
				if (b === defaultCurrency) {
					return 1;
				}
			}
			return a.localeCompare(b);
		})
		.map(([currency, amount]) => ({ currency, amount }));
}

export function formatStageTotals(items: readonly MoneyItem[], locale?: string, defaultCurrency?: string): string {
	const grouped = groupCurrencyTotals(items, defaultCurrency);
	if (grouped.length === 0) {
		return "";
	}
	return grouped.map(({ amount, currency }) => formatMoney(amount, currency, locale)).join(" · ");
}
