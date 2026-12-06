export type ToolLabelStatus = "pending" | "complete" | "error";

export interface ToolLabelResult {
	status: ToolLabelStatus;
	text: string;
}

export interface ToolLabelContext {
	dealNames?: ReadonlyMap<string, string>;
	moduleLabels?: Readonly<Record<string, string>>;
	stageNames?: ReadonlyMap<string, string>;
}

export interface ToolCallLabelInput {
	arguments?: string;
	input?: unknown;
	name: string;
	output?: unknown;
	state?: string;
}

export interface ToolContextPart {
	name?: string;
	output?: unknown;
	type: string;
}

const DEFAULT_MODULE_NAMES: Readonly<Record<string, string>> = {
	deals: "Deals",
};

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readString(record: Record<string, unknown> | undefined, key: string): string | undefined {
	const value = record?.[key];
	if (typeof value !== "string") {
		return undefined;
	}
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

function extractTextFromContentArray(parts: readonly unknown[]): string {
	let text = "";
	for (const part of parts) {
		if (isRecord(part) && part.type === "text" && typeof part.content === "string") {
			text += part.content;
		}
	}
	return text;
}

function parseJsonRecord(value: unknown): Record<string, unknown> | undefined {
	if (isRecord(value)) {
		return value;
	}
	const raw = Array.isArray(value) ? extractTextFromContentArray(value) : value;
	if (typeof raw !== "string" || raw.trim().length === 0) {
		return undefined;
	}
	try {
		const parsed: unknown = JSON.parse(raw);
		return isRecord(parsed) ? parsed : undefined;
	} catch {
		return undefined;
	}
}

function resolveModuleName(moduleKey: string | undefined, context?: ToolLabelContext): string | undefined {
	if (!moduleKey) {
		return undefined;
	}
	return context?.moduleLabels?.[moduleKey] ?? DEFAULT_MODULE_NAMES[moduleKey];
}

function formatToolError(
	verbPhrase: string,
	output: Record<string, unknown> | undefined,
	state: string | undefined
): ToolLabelResult | null {
	if (output?.ok === false) {
		const reason = readString(output, "error");
		return {
			status: "error",
			text: reason ? `Couldn't ${verbPhrase}: ${reason}` : `Couldn't ${verbPhrase}.`,
		};
	}
	if (state === "error") {
		return { status: "error", text: `Couldn't ${verbPhrase}.` };
	}
	return null;
}

function collectIdNameEntries(items: unknown, target: Map<string, string>): void {
	if (!Array.isArray(items)) {
		return;
	}
	for (const item of items) {
		if (isRecord(item) && typeof item.id === "string" && typeof item.name === "string") {
			target.set(item.id, item.name);
		}
	}
}

export function mergeKylaToolLabelContext(
	messages: readonly { parts: readonly ToolContextPart[] }[],
	baseContext?: ToolLabelContext
): ToolLabelContext {
	const dealNames = new Map<string, string>(baseContext?.dealNames);
	const stageNames = new Map<string, string>(baseContext?.stageNames);

	for (const message of messages) {
		for (const part of message.parts) {
			if (part.type !== "tool-call") {
				continue;
			}
			const output = parseJsonRecord(part.output);
			if (output?.ok !== true) {
				continue;
			}
			if (part.name === "find_deals") {
				collectIdNameEntries(output.deals, dealNames);
				collectIdNameEntries(output.stages, stageNames);
			} else if (
				part.name === "move_deal_to_stage" &&
				typeof output.dealId === "string" &&
				typeof output.dealName === "string"
			) {
				dealNames.set(output.dealId, output.dealName);
			}
		}
	}

	return {
		dealNames,
		stageNames,
		moduleLabels: baseContext?.moduleLabels,
	};
}

export function formatFindDealsLabel(part: ToolCallLabelInput, context?: ToolLabelContext): ToolLabelResult {
	const output = parseJsonRecord(part.output);
	if (output?.ok === true && Array.isArray(output.deals)) {
		const count = output.deals.length;
		if (count === 0) {
			return { status: "complete", text: "No deals found" };
		}
		return {
			status: "complete",
			text: count === 1 ? "Found 1 deal" : `Found ${count} deals`,
		};
	}
	const errorLabel = formatToolError("find deals", output, part.state);
	if (errorLabel) {
		return errorLabel;
	}

	const input = parseJsonRecord(part.input ?? part.arguments);
	const query = readString(input, "query");
	if (query) {
		return { status: "pending", text: `Finding deals matching "${query}"…` };
	}
	const stageId = readString(input, "stageId");
	const stageName = stageId ? context?.stageNames?.get(stageId) : undefined;
	if (stageName) {
		return { status: "pending", text: `Finding deals in ${stageName}…` };
	}
	return { status: "pending", text: "Finding deals…" };
}

export function formatMoveDealToStageLabel(part: ToolCallLabelInput, context?: ToolLabelContext): ToolLabelResult {
	const input = parseJsonRecord(part.input ?? part.arguments);
	const output = parseJsonRecord(part.output);
	const dealId = readString(input, "dealId");
	const knownDealName = (dealId ? context?.dealNames?.get(dealId) : undefined) ?? readString(output, "dealName");

	if (output?.ok === true) {
		const dealName = readString(output, "dealName") ?? knownDealName;
		const toStageName = readString(output, "toStageName");
		if (dealName && toStageName) {
			return { status: "complete", text: `Moved ${dealName} to ${toStageName}` };
		}
		return { status: "complete", text: "Moved deal" };
	}
	const errorLabel = formatToolError(`move ${knownDealName ?? "deal"}`, output, part.state);
	if (errorLabel) {
		return errorLabel;
	}

	return {
		status: "pending",
		text: knownDealName ? `Moving ${knownDealName}…` : "Moving deal…",
	};
}

export function formatRenameModuleLabel(part: ToolCallLabelInput, context?: ToolLabelContext): ToolLabelResult {
	const input = parseJsonRecord(part.input ?? part.arguments);
	const output = parseJsonRecord(part.output);
	const moduleKey = readString(input, "moduleKey");
	const currentName = resolveModuleName(moduleKey, context);

	if (output?.ok === true) {
		const previousLabel = readString(output, "previousLabel") ?? currentName;
		const newLabel = readString(output, "newLabel");
		if (previousLabel && newLabel) {
			return { status: "complete", text: `Renamed ${previousLabel} to ${newLabel}` };
		}
		return { status: "complete", text: "Renamed module" };
	}
	const errorLabel = formatToolError(`rename ${currentName ?? "module"}`, output, part.state);
	if (errorLabel) {
		return errorLabel;
	}

	const nextLabel = readString(input, "label");
	if (currentName && nextLabel) {
		return { status: "pending", text: `Renaming ${currentName} to ${nextLabel}…` };
	}
	if (currentName) {
		return { status: "pending", text: `Renaming ${currentName}…` };
	}
	return { status: "pending", text: "Renaming module…" };
}

export function formatKylaToolCallLabel(part: ToolCallLabelInput, context?: ToolLabelContext): ToolLabelResult {
	switch (part.name) {
		case "find_deals":
			return formatFindDealsLabel(part, context);
		case "move_deal_to_stage":
			return formatMoveDealToStageLabel(part, context);
		case "rename_module":
			return formatRenameModuleLabel(part, context);
		default: {
			const output = parseJsonRecord(part.output);
			if (output?.ok === false || part.state === "error") {
				return { status: "error", text: "Action couldn't be completed." };
			}
			if (output !== undefined || part.state === "complete") {
				return { status: "complete", text: "Done" };
			}
			return { status: "pending", text: "Working…" };
		}
	}
}
