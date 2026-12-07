import { chat, toolDefinition } from "@tanstack/ai";
import { fakeText } from "@tanstack/ai/testing";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
	createKylaTimingMiddleware,
	DEFAULT_KYLA_MAX_ITERATIONS,
	DEFAULT_KYLA_TURN_BUDGET_MS,
	KYLA_OUT_OF_TIME_MESSAGE,
} from "./timing-middleware";

const echoTool = toolDefinition({
	name: "echo_step",
	description: "Echoes a step label",
	inputSchema: z.object({ step: z.string() }),
	outputSchema: z.object({ echoed: z.string() }),
}).server((input) => ({ echoed: input.step }));

describe("createKylaTimingMiddleware", () => {
	it("stops the agent loop at maxIterations without flagging stoppedByBudget or appending the out-of-time line", async () => {
		expect(DEFAULT_KYLA_MAX_ITERATIONS).toBe(25);
		expect(DEFAULT_KYLA_TURN_BUDGET_MS).toBe(240_000);

		const fake = fakeText();
		fake.setResponses([
			{ toolCalls: [{ name: "echo_step", input: { step: "one" } }] },
			{ toolCalls: [{ name: "echo_step", input: { step: "two" } }] },
			{ text: "Should never reach iteration 2" },
		]);

		let clock = 1000;
		const timing = createKylaTimingMiddleware({
			maxIterations: 2,
			turnBudgetMs: 60_000,
			startedAt: clock,
			now: () => clock,
		});

		let streamedText = "";
		for await (const chunk of chat({
			adapter: fake,
			messages: [{ role: "user", content: "Run steps" }],
			tools: [echoTool],
			threadId: "thr_test_loop_cap",
			runId: "run_test_loop_cap",
			agentLoopStrategy: timing.agentLoopStrategy,
			middleware: [timing],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT") {
				streamedText += chunk.delta;
			}
			clock += 5;
		}

		expect(fake.state.callCount).toBe(2);
		expect(streamedText).not.toContain(KYLA_OUT_OF_TIME_MESSAGE);
		expect(timing.getTelemetry()).toMatchObject({
			modelCalls: 2,
			stoppedByBudget: false,
		});
	});

	it("stops before the next model call when turnBudgetMs is exceeded, appends the out-of-time line to stream and downstream middleware, and sets stoppedByBudget", async () => {
		let clock = 1000;
		const fake = fakeText();
		fake.setResponses([
			() => {
				clock += 150;
				return { toolCalls: [{ name: "echo_step", input: { step: "one" } }] };
			},
			{ text: "Should never run after budget is exhausted" },
		]);

		const timing = createKylaTimingMiddleware({
			maxIterations: 25,
			turnBudgetMs: 100,
			startedAt: clock,
			now: () => clock,
		});

		const downstreamChunks: string[] = [];
		let downstreamText = "";

		let streamedText = "";
		for await (const chunk of chat({
			adapter: fake,
			messages: [{ role: "user", content: "Do work" }],
			tools: [echoTool],
			threadId: "thr_test_budget",
			runId: "run_test_budget",
			agentLoopStrategy: timing.agentLoopStrategy,
			middleware: [
				timing,
				{
					name: "downstream-observer",
					onChunk(_ctx, observedChunk) {
						downstreamChunks.push(observedChunk.type);
						if (observedChunk.type === "TEXT_MESSAGE_CONTENT") {
							downstreamText += observedChunk.delta;
						}
					},
				},
			],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT") {
				streamedText += chunk.delta;
			}
		}

		expect(fake.state.callCount).toBe(1);
		expect(streamedText).toBe(KYLA_OUT_OF_TIME_MESSAGE);
		expect(downstreamText).toBe(KYLA_OUT_OF_TIME_MESSAGE);
		expect(downstreamChunks.lastIndexOf("TEXT_MESSAGE_CONTENT")).toBeLessThan(
			downstreamChunks.lastIndexOf("RUN_FINISHED")
		);
		expect(timing.getTelemetry()).toMatchObject({
			modelCalls: 1,
			stoppedByBudget: true,
		});
	});

	it("measures every model call excluding tool time and reports the longest as maxModelCallMs plus firstTextMs", async () => {
		const runTwoCallTurn = async (durations: { call0Ms: number; call1Ms: number; toolMs: number }) => {
			let clock = 1000;
			const slowTool = toolDefinition({
				name: "slow_step",
				description: "Advances clock during tool execution",
				inputSchema: z.object({ ms: z.number() }),
				outputSchema: z.object({ ok: z.boolean() }),
			}).server((input) => {
				clock += input.ms;
				return { ok: true };
			});

			const fake = fakeText();
			fake.setResponses([
				() => {
					clock += durations.call0Ms;
					return { toolCalls: [{ name: "slow_step", input: { ms: durations.toolMs } }] };
				},
				() => {
					clock += durations.call1Ms;
					return { text: "Done" };
				},
			]);

			const timing = createKylaTimingMiddleware({
				startedAt: clock,
				now: () => clock,
			});

			for await (const _chunk of chat({
				adapter: fake,
				messages: [{ role: "user", content: "Run turn" }],
				tools: [slowTool],
				threadId: "thr_timing",
				runId: "run_timing",
				agentLoopStrategy: timing.agentLoopStrategy,
				middleware: [timing],
			})) {
				// consume
			}

			return timing.getTelemetry();
		};

		// Second call longer than first (tool time 200ms excluded).
		expect(await runTwoCallTurn({ call0Ms: 40, toolMs: 200, call1Ms: 85 })).toEqual({
			modelCalls: 2,
			maxModelCallMs: 85,
			firstTextMs: 325,
			stoppedByBudget: false,
		});

		// First call longer than second (reports longest, not last).
		expect(await runTwoCallTurn({ call0Ms: 90, toolMs: 200, call1Ms: 30 })).toEqual({
			modelCalls: 2,
			maxModelCallMs: 90,
			firstTextMs: 320,
			stoppedByBudget: false,
		});
	});

	it("does not flag stoppedByBudget or append out-of-time text when a single-call turn finishes normally past turnBudgetMs", async () => {
		let clock = 1000;
		const fake = fakeText();
		fake.setResponses([
			() => {
				clock += 150;
				return { text: "Finished on the first call." };
			},
		]);

		const timing = createKylaTimingMiddleware({
			turnBudgetMs: 100,
			startedAt: clock,
			now: () => clock,
		});

		let streamedText = "";
		for await (const chunk of chat({
			adapter: fake,
			messages: [{ role: "user", content: "Quick question" }],
			tools: [echoTool],
			threadId: "thr_single_slow",
			runId: "run_single_slow",
			agentLoopStrategy: timing.agentLoopStrategy,
			middleware: [timing],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT") {
				streamedText += chunk.delta;
			}
		}

		expect(fake.state.callCount).toBe(1);
		expect(streamedText).toBe("Finished on the first call.");
		expect(timing.getTelemetry()).toEqual({
			modelCalls: 1,
			maxModelCallMs: 150,
			firstTextMs: 150,
			stoppedByBudget: false,
		});
	});

	it("invokes custom onBudgetExhausted handoff seam instead of appending the default out-of-time line", async () => {
		let clock = 1000;
		const fake = fakeText();
		fake.setResponses([
			() => {
				clock += 150;
				return { toolCalls: [{ name: "echo_step", input: { step: "one" } }] };
			},
			{ text: "Should not run" },
		]);

		const handoffCalls: { runId: string; threadId: string }[] = [];
		const timing = createKylaTimingMiddleware({
			turnBudgetMs: 100,
			startedAt: clock,
			now: () => clock,
			onBudgetExhausted(ctx) {
				handoffCalls.push({ runId: ctx.runId, threadId: ctx.threadId });
				return [];
			},
		});

		let streamedText = "";
		for await (const chunk of chat({
			adapter: fake,
			messages: [{ role: "user", content: "Long task" }],
			tools: [echoTool],
			threadId: "thr_handoff",
			runId: "run_handoff",
			agentLoopStrategy: timing.agentLoopStrategy,
			middleware: [timing],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT") {
				streamedText += chunk.delta;
			}
		}

		expect(fake.state.callCount).toBe(1);
		expect(streamedText).toBe("");
		expect(handoffCalls).toEqual([{ runId: "run_handoff", threadId: "thr_handoff" }]);
		expect(timing.getTelemetry()).toEqual({
			modelCalls: 1,
			maxModelCallMs: 150,
			firstTextMs: undefined,
			stoppedByBudget: true,
		});
	});

	it("keeps stoppedByBudget false when a run is aborted during tool execution past turnBudgetMs", async () => {
		let clock = 1000;
		const abortController = new AbortController();
		const abortingTool = toolDefinition({
			name: "abort_step",
			description: "Advances clock past budget and aborts the run",
			inputSchema: z.object({}),
			outputSchema: z.object({ ok: z.boolean() }),
		}).server(() => {
			clock += 200;
			abortController.abort("user stopped");
			return { ok: true };
		});

		const fake = fakeText();
		fake.setResponses([
			() => {
				clock += 30;
				return { toolCalls: [{ name: "abort_step", input: {} }] };
			},
			{ text: "Should never run" },
		]);

		const timing = createKylaTimingMiddleware({
			turnBudgetMs: 100,
			startedAt: clock,
			now: () => clock,
		});

		let streamedText = "";
		for await (const chunk of chat({
			adapter: fake,
			messages: [{ role: "user", content: "Run and abort" }],
			tools: [abortingTool],
			threadId: "thr_abort_past_budget",
			runId: "run_abort_past_budget",
			abortController,
			agentLoopStrategy: timing.agentLoopStrategy,
			middleware: [timing],
		})) {
			if (chunk.type === "TEXT_MESSAGE_CONTENT") {
				streamedText += chunk.delta;
			}
		}

		expect(fake.state.callCount).toBe(1);
		expect(streamedText).toBe("");
		expect(timing.getTelemetry()).toEqual({
			modelCalls: 1,
			maxModelCallMs: 30,
			firstTextMs: undefined,
			stoppedByBudget: false,
		});
	});
});
