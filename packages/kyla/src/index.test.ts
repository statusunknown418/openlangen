import { readFileSync } from "node:fs";
import { chat } from "@tanstack/ai";
import { describe, expect, it } from "vitest";
import { createKylaChatOptions, createKylaModel, DEFAULT_KYLA_MODEL, KYLA_SYSTEM_PROMPT, kylaModel } from "./index";

const UNPRICED_MODEL_RE = /unpriced model/i;

function resolveRequestUrl(input: string | URL | Request): string {
	if (typeof input === "string") {
		return input;
	}
	if (input instanceof URL) {
		return input.toString();
	}
	return input.url;
}

function createSseFetch(onRequest: (url: string, body: Record<string, unknown>, headers: Headers) => void) {
	return (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
		const url = resolveRequestUrl(input);
		const headers = new Headers(init?.headers);
		const body = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
		onRequest(url, body, headers);

		const sse = [
			`data: ${JSON.stringify({
				id: "chatcmpl-test",
				object: "chat.completion.chunk",
				created: 1_700_000_000,
				model: body.model,
				choices: [{ index: 0, delta: { role: "assistant", content: "Hello" }, finish_reason: null }],
			})}`,
			`data: ${JSON.stringify({
				id: "chatcmpl-test",
				object: "chat.completion.chunk",
				created: 1_700_000_000,
				model: body.model,
				choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
			})}`,
			"data: [DONE]",
			"",
		].join("\n\n");

		return Promise.resolve(
			new Response(sse, {
				status: 200,
				headers: { "content-type": "text/event-stream" },
			})
		);
	};
}

describe("@openlangen/kyla", () => {
	it("does not depend on auth or api packages", () => {
		const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")) as {
			dependencies?: Record<string, string>;
			devDependencies?: Record<string, string>;
		};
		const allDeps = { ...pkg.dependencies, ...pkg.devDependencies };
		expect(allDeps["@openlangen/auth"]).toBeUndefined();
		expect(allDeps["@openlangen/api"]).toBeUndefined();
	});

	it("exports a stable, non-empty constant system prompt and default Haiku gateway model", () => {
		expect(KYLA_SYSTEM_PROMPT.length).toBeGreaterThan(40);
		expect(KYLA_SYSTEM_PROMPT).toContain("Kyla");
		expect(DEFAULT_KYLA_MODEL).toBe("anthropic/claude-haiku-5.5");
	});

	it.each([DEFAULT_KYLA_MODEL, "anthropic/claude-haiku-4.5"])(
		"passes reasoning off, prompt caching, and stable system prompt to Vercel AI Gateway for %s",
		async (model) => {
			let capturedUrl = "";
			let capturedBody: Record<string, unknown> = {};
			let capturedAuth = "";

			const resolveModel = createKylaModel({
				apiKey: "vgw_test_key",
				model,
				fetch: createSseFetch((url, body, headers) => {
					capturedUrl = url;
					capturedBody = body;
					capturedAuth = headers.get("authorization") ?? "";
				}),
			});

			const resolved = await resolveModel("org_testworkspace000000000001");
			expect(resolved.keySource).toBe("platform");
			expect(resolved.model).toBe(model);

			const options = createKylaChatOptions(resolved);
			expect(options.reasoning).toBe("off");
			expect(options.promptCache).toBe("short");
			expect(options.systemPrompts).toEqual([KYLA_SYSTEM_PROMPT]);

			let text = "";
			for await (const chunk of chat({
				...options,
				threadId: "thr_tz4a98xxat96iws9zmbrgj3a",
				messages: [{ role: "user", content: "Hi Kyla" }],
			})) {
				if (chunk.type === "TEXT_MESSAGE_CONTENT") {
					text += chunk.delta;
				}
			}

			expect(text).toBe("Hello");
			expect(capturedUrl).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
			expect(capturedAuth).toBe("Bearer vgw_test_key");
			expect(capturedBody.model).toBe(model);
			expect(capturedBody.reasoning).toEqual({ enabled: false });
			expect(capturedBody.providerOptions).toEqual({ gateway: { caching: "auto" } });
			expect(capturedBody.messages).toEqual([
				{ role: "system", content: KYLA_SYSTEM_PROMPT },
				{ role: "user", content: "Hi Kyla" },
			]);
		}
	);

	it("returns platform keySource from kylaModel seam", () => {
		const resolved = kylaModel("org_testworkspace000000000001", { apiKey: "vgw_test_key" });
		expect(resolved.keySource).toBe("platform");
		expect(resolved.model).toBe(DEFAULT_KYLA_MODEL);
	});

	it("refuses to initialize when configured KYLA_MODEL has no entry in the price table", () => {
		// Valid Vercel AI Gateway model ID, but not present in MODEL_PRICES.
		expect(() => createKylaModel({ apiKey: "vgw_test_key", model: "anthropic/claude-opus-5.5" })).toThrow(
			UNPRICED_MODEL_RE
		);
		expect(() =>
			kylaModel("org_testworkspace000000000001", { apiKey: "vgw_test_key", model: "anthropic/claude-opus-5.5" })
		).toThrow(UNPRICED_MODEL_RE);
	});
});
