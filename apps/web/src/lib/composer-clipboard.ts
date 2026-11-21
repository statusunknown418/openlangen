import type { ComposerPart, ComposerValue } from "./composer-document";

export const COMPOSER_CLIPBOARD_TYPE = "application/x-coss-composer";

function parseToken(part: Record<string, unknown>): ComposerPart | null {
	if (
		(part.type !== "mention" && part.type !== "action") ||
		typeof part.id !== "string" ||
		typeof part.label !== "string" ||
		typeof part.trigger !== "string"
	) {
		return null;
	}
	return {
		type: part.type,
		id: part.id,
		label: part.label,
		trigger: part.trigger,
		...(typeof part.kind === "string" ? { kind: part.kind } : {}),
		...(typeof part.data === "string" ? { data: part.data } : {}),
		...(typeof part.text === "string" ? { text: part.text } : {}),
	};
}

export function parseComposerClipboard(raw: string): ComposerValue | null {
	if (!raw || raw.length > 100_000) {
		return null;
	}
	try {
		const value: unknown = JSON.parse(raw);
		if (!Array.isArray(value) || value.length > 1000) {
			return null;
		}
		const parts: ComposerPart[] = [];
		for (const part of value) {
			if (!part || typeof part !== "object") {
				return null;
			}
			if (part.type === "text" && typeof part.text === "string") {
				parts.push({ type: "text", text: part.text });
				continue;
			}
			const token = parseToken(part);
			if (!token) {
				return null;
			}
			parts.push(token);
		}
		return parts;
	} catch {
		return null;
	}
}
