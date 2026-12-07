import type { RecordUsageInput } from "@openlangen/core";
import { newId } from "@openlangen/id";
import { chat } from "@tanstack/ai";
import { fakeText } from "@tanstack/ai/testing";
import { describe, expect, it } from "vitest";
import { createKylaUsageMiddleware, mapTokenUsage } from "./usage-middleware";

describe("mapTokenUsage", () => {
	it("subtracts cached and cache-write tokens from promptTokens and flags 1h cache writes without double-counting", () => {
		expect(
			mapTokenUsage({
				promptTokens: 1000,
				completionTokens: 250,
				totalTokens: 1250,
				promptTokensDetails: {
					cachedTokens: 300,
					cacheWriteTokens: 150,
				},
			})
		).toEqual({
			inputTokens: 550,
			outputTokens: 250,
			cacheReadTokens: 300,
			cacheWriteTokens: 150,
			hasCacheWrite1h: false,
		});

		// Per TanStack AI's PromptTokensDetails, cacheWrite1hTokens is the 1h subset of cacheWriteTokens.
		expect(
			mapTokenUsage({
				promptTokens: 1000,
				completionTokens: 100,
				totalTokens: 1100,
				promptTokensDetails: {
					cachedTokens: 200,
					cacheWriteTokens: 100,
					cacheWrite1hTokens: 50,
				},
			})
		).toEqual({
			inputTokens: 700,
			outputTokens: 100,
			cacheReadTokens: 200,
			cacheWriteTokens: 100,
			hasCacheWrite1h: true,
		});

		// Adapter populating only cacheWrite1hTokens without cacheWriteTokens still counts them.
		expect(
			mapTokenUsage({
				promptTokens: 1000,
				completionTokens: 100,
				totalTokens: 1100,
				promptTokensDetails: {
					cachedTokens: 200,
					cacheWrite1hTokens: 50,
				},
			})
		).toEqual({
			inputTokens: 750,
			outputTokens: 100,
			cacheReadTokens: 200,
			cacheWriteTokens: 50,
			hasCacheWrite1h: true,
		});

		expect(
			mapTokenUsage({
				promptTokens: 40,
				completionTokens: 10,
				totalTokens: 50,
			})
		).toEqual({
			inputTokens: 40,
			outputTokens: 10,
			cacheReadTokens: 0,
			cacheWriteTokens: 0,
			hasCacheWrite1h: false,
		});
	});
});

describe("createKylaUsageMiddleware", () => {
	it("records usage via ctx.defer without blocking streamed text chunks and attaches metadata", async () => {
		const workspaceId = newId("organization");
		const memberId = newId("member");
		const runId = newId("chatRun");
		const threadId = newId("chatThread");

		const recorded: RecordUsageInput[] = [];
		const eventsOrder: string[] = [];

		let releaseWrite!: () => void;
		const writeGate = new Promise<void>((resolve) => {
			releaseWrite = resolve;
		});

		const fake = fakeText({ cache: true });
		fake.setResponses([{ text: "Hello world" }]);

		const middleware = createKylaUsageMiddleware({
			workspaceId,
			onBehalfOfMemberId: memberId,
			keySource: "platform",
			runId,
			threadId,
			recordUsageFn: async (input) => {
				eventsOrder.push("usage_started");
				await writeGate;
				recorded.push(input);
				eventsOrder.push("usage_finished");
			},
		});

		const stream = chat({
			adapter: fake,
			messages: [{ role: "user", content: "Hi" }],
			runId,
			threadId,
			middleware: [middleware],
		});

		let sawText = false;
		for await (const chunk of stream) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT" && chunk.delta && !sawText) {
				sawText = true;
				eventsOrder.push("first_text_chunk");
				// Release the deferred usage write only after text has already streamed.
				releaseWrite();
			}
		}

		expect(sawText).toBe(true);
		expect(eventsOrder[0]).toBe("first_text_chunk");
		expect(eventsOrder).toContain("usage_finished");
		expect(recorded).toHaveLength(1);
		expect(recorded[0]).toMatchObject({
			workspaceId,
			actorKind: "kyla",
			actorId: runId,
			onBehalfOfMemberId: memberId,
			provider: "fake",
			model: "fake-model",
			usageReported: true,
			keySource: "platform",
			runId,
			threadId,
			iteration: 0,
		});
		expect((recorded[0]?.inputTokens ?? 0) + (recorded[0]?.cacheWriteTokens ?? 0)).toBeGreaterThan(0);
		expect(recorded[0]?.outputTokens).toBeGreaterThan(0);
	});

	it("reports usage write failures via telemetry and onError without failing the chat stream", async () => {
		const fake = fakeText();
		fake.setResponses([{ text: "Stream still succeeds" }]);
		const threadId = newId("chatThread");
		const runId = newId("chatRun");

		const errors: unknown[] = [];
		const middleware = createKylaUsageMiddleware({
			workspaceId: newId("organization"),
			onBehalfOfMemberId: newId("member"),
			keySource: "platform",
			runId,
			threadId,
			recordUsageFn: () => Promise.reject(new Error("DB write failed")),
			onError: (error) => errors.push(error),
		});

		let text = "";
		for await (const chunk of chat({
			adapter: fake,
			messages: [{ role: "user", content: "Hi" }],
			runId,
			threadId,
			middleware: [middleware],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT") {
				text += chunk.delta;
			}
		}

		expect(text).toBe("Stream still succeeds");
		expect(errors).toHaveLength(1);
		expect((errors[0] as Error).message).toBe("DB write failed");
		const telemetry = await middleware.whenSettled();
		expect(telemetry.cacheWrite1h).toBe(false);
		expect(telemetry.errors).toHaveLength(1);
	});

	it("flags cacheWrite1h when 1-hour cache write tokens are reported", async () => {
		let flagged = false;
		const recorded: RecordUsageInput[] = [];
		const threadId = newId("chatThread");
		const runId = newId("chatRun");
		const workspaceId = newId("organization");
		const memberId = newId("member");

		const middleware = createKylaUsageMiddleware({
			workspaceId,
			onBehalfOfMemberId: memberId,
			keySource: "platform",
			runId,
			threadId,
			onCacheWrite1h: () => {
				flagged = true;
			},
			recordUsageFn: (input) => {
				recorded.push(input);
				return Promise.resolve();
			},
		});

		const deferred: Promise<unknown>[] = [];
		const fakeCtx = {
			provider: "vercel-gateway",
			model: "anthropic/claude-haiku-5.5",
			iteration: 0,
			runId,
			threadId,
			defer: (p: Promise<unknown>) => {
				deferred.push(p);
			},
		} as unknown as Parameters<NonNullable<typeof middleware.onUsage>>[0];

		middleware.onIteration?.(fakeCtx, { iteration: 0, messageId: "msg_1" });
		middleware.onUsage?.(fakeCtx, {
			promptTokens: 500,
			completionTokens: 50,
			totalTokens: 550,
			promptTokensDetails: {
				cachedTokens: 100,
				cacheWriteTokens: 50,
				cacheWrite1hTokens: 25,
			},
		});
		await Promise.allSettled(deferred);

		expect(flagged).toBe(true);
		const telemetry = await middleware.whenSettled();
		expect(telemetry.cacheWrite1h).toBe(true);
		expect(recorded).toEqual([
			expect.objectContaining({
				inputTokens: 350,
				outputTokens: 50,
				cacheReadTokens: 100,
				cacheWriteTokens: 50,
				usageReported: true,
			}),
		]);
	});

	it("writes a gap row when aborted mid-stream or when RUN_ERROR yields without usage", async () => {
		const workspaceId = newId("organization");
		const memberId = newId("member");
		const runId = newId("chatRun");
		const threadId = newId("chatThread");

		// 1. Aborted slow stream.
		const abortedRecorded: RecordUsageInput[] = [];
		const slowFake = fakeText({ tokensPerSecond: 10 });
		slowFake.setResponses([{ text: "One two three four five six seven eight nine ten eleven twelve" }]);
		const abortController = new AbortController();

		const abortMw = createKylaUsageMiddleware({
			workspaceId,
			onBehalfOfMemberId: memberId,
			keySource: "platform",
			runId,
			threadId,
			recordUsageFn: (input) => {
				abortedRecorded.push(input);
				return Promise.resolve();
			},
		});

		for await (const chunk of chat({
			adapter: slowFake,
			messages: [{ role: "user", content: "Stream slowly" }],
			runId,
			threadId,
			abortController,
			middleware: [abortMw],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT" && chunk.delta) {
				abortController.abort("user stopped");
			}
		}

		expect(abortedRecorded).toEqual([
			{
				workspaceId,
				actorKind: "kyla",
				actorId: runId,
				onBehalfOfMemberId: memberId,
				provider: "fake",
				model: "fake-model",
				inputTokens: 0,
				outputTokens: 0,
				cacheReadTokens: 0,
				cacheWriteTokens: 0,
				usageReported: false,
				keySource: "platform",
				runId,
				threadId,
				iteration: 0,
			},
		]);

		// 2. RUN_ERROR without reported usage.
		const errorRecorded: RecordUsageInput[] = [];
		const errorFake = fakeText();
		errorFake.setResponses([{ error: "Provider failed" }]);

		const errorMw = createKylaUsageMiddleware({
			workspaceId,
			onBehalfOfMemberId: memberId,
			keySource: "platform",
			runId,
			threadId,
			recordUsageFn: (input) => {
				errorRecorded.push(input);
				return Promise.resolve();
			},
		});

		for await (const _chunk of chat({
			adapter: errorFake,
			messages: [{ role: "user", content: "Fail" }],
			runId,
			threadId,
			middleware: [errorMw],
		})) {
			// consume stream
		}

		expect(errorRecorded).toEqual([
			expect.objectContaining({
				usageReported: false,
				inputTokens: 0,
				outputTokens: 0,
				cacheReadTokens: 0,
				cacheWriteTokens: 0,
				iteration: 0,
			}),
		]);
	});
});
