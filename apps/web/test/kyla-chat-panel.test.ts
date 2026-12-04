// @vitest-environment jsdom
import { isId } from "@openlangen/id";
import { act, cleanup, fireEvent, render, waitFor, within } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { KylaChatPanel } from "../src/components/kyla-chat-panel";

function resolveRequestUrl(input: string | URL | Request): string {
	if (typeof input === "string") {
		return input;
	}
	if (input instanceof URL) {
		return input.toString();
	}
	return input.url;
}

function sseLine(event: Record<string, unknown>): Uint8Array {
	return new TextEncoder().encode(`data: ${JSON.stringify(event)}\n\n`);
}

function createControlledSseResponse() {
	let controller!: ReadableStreamDefaultController<Uint8Array>;
	const stream = new ReadableStream<Uint8Array>({
		start(c) {
			controller = c;
		},
	});
	return {
		response: new Response(stream, {
			status: 200,
			headers: { "content-type": "text/event-stream" },
		}),
		push(event: Record<string, unknown>) {
			controller.enqueue(sseLine(event));
		},
		close() {
			controller.close();
		},
	};
}

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("KylaChatPanel", () => {
	it("toggles via Mod+J and rail button, focuses Message Kyla on open, and restores focus on close", () => {
		const { getByRole, queryByRole } = render(
			createElement(
				"div",
				null,
				createElement("button", { type: "button" }, "Board card"),
				createElement(KylaChatPanel, { workspaceSlug: "acme" })
			) as ReactNode
		);

		const boardCard = getByRole("button", { name: "Board card" });
		boardCard.focus();
		expect(document.activeElement).toBe(boardCard);

		// Initially closed: rail button is named "Open Kyla".
		const toggleButton = getByRole("button", { name: "Open Kyla" });
		expect(toggleButton.getAttribute("aria-expanded")).toBe("false");
		expect(queryByRole("region", { name: "Kyla" })).toBeNull();

		// Open with Mod+J -> panel region "Kyla" appears, focus moves to "Message Kyla".
		fireEvent.keyDown(window, { key: "j", metaKey: true });

		const panel = getByRole("region", { name: "Kyla" });
		const input = within(panel).getByRole("textbox", { name: "Message Kyla" });
		expect(document.activeElement).toBe(input);
		expect(getByRole("button", { name: "Close Kyla" }).getAttribute("aria-expanded")).toBe("true");
		const log = within(panel).getByRole("log");
		expect(log.getAttribute("aria-live")).toBe("polite");

		// Close with Esc while idle -> panel closes and focus returns to Board card.
		fireEvent.keyDown(input, { key: "Escape" });
		expect(queryByRole("region", { name: "Kyla" })).toBeNull();
		expect(document.activeElement).toBe(boardCard);

		// Open via toggle button click and close via Ctrl+J.
		fireEvent.click(getByRole("button", { name: "Open Kyla" }));
		expect(getByRole("region", { name: "Kyla" })).toBeTruthy();
		fireEvent.keyDown(window, { key: "j", ctrlKey: true });
		expect(queryByRole("region", { name: "Kyla" })).toBeNull();
	});

	it("sends on Enter, inserts newline on Shift+Enter, streams reply, and swaps Send/Stop mutually exclusively", async () => {
		const sse = createControlledSseResponse();
		let capturedUrl = "";
		let capturedBody: Record<string, unknown> = {};
		let capturedSignal: AbortSignal | undefined;

		vi.spyOn(globalThis, "fetch").mockImplementation((requestInput, init) => {
			capturedUrl = resolveRequestUrl(requestInput);
			capturedBody = typeof init?.body === "string" ? (JSON.parse(init.body) as Record<string, unknown>) : {};
			capturedSignal = init?.signal ?? undefined;
			return Promise.resolve(sse.response);
		});

		const { getByRole, queryByRole } = render(createElement(KylaChatPanel, { workspaceSlug: "acme" }) as ReactNode);

		fireEvent.click(getByRole("button", { name: "Open Kyla" }));
		const input = getByRole("textbox", { name: "Message Kyla" }) as HTMLTextAreaElement;

		// Idle: Send button shown, Stop button hidden.
		expect(getByRole("button", { name: "Send" })).toBeTruthy();
		expect(queryByRole("button", { name: "Stop" })).toBeNull();

		// Shift+Enter does NOT send.
		fireEvent.change(input, { target: { value: "Line one" } });
		fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
		expect(globalThis.fetch).not.toHaveBeenCalled();

		// Enter sends { threadId, message } strictly.
		fireEvent.keyDown(input, { key: "Enter" });

		await waitFor(() => {
			expect(globalThis.fetch).toHaveBeenCalledTimes(1);
		});
		expect(capturedUrl).toBe("/api/chat/acme");
		expect(Object.keys(capturedBody).sort()).toEqual(["message", "threadId"]);
		expect(capturedBody.message).toBe("Line one");
		expect(typeof capturedBody.threadId === "string" && isId("chatThread", capturedBody.threadId)).toBe(true);
		expect(input.value).toBe("");

		// While streaming: Stop button shown, Send button hidden.
		await waitFor(() => {
			expect(getByRole("button", { name: "Stop" })).toBeTruthy();
			expect(queryByRole("button", { name: "Send" })).toBeNull();
		});

		const runId = "run_tz4a98xxat96iws9zmbrgj3a";
		const messageId = "msg_tz4a98xxat96iws9zmbrgj3a";
		act(() => {
			sse.push({ type: "RUN_STARTED", threadId: capturedBody.threadId, runId, timestamp: Date.now() });
			sse.push({ type: "TEXT_MESSAGE_START", messageId, role: "assistant", timestamp: Date.now() });
			sse.push({ type: "TEXT_MESSAGE_CONTENT", messageId, delta: "Hello ", timestamp: Date.now() });
		});

		const log = getByRole("log");
		await waitFor(() => {
			expect(log.textContent).toContain("Hello");
		});

		act(() => {
			sse.push({ type: "TEXT_MESSAGE_CONTENT", messageId, delta: "world!", timestamp: Date.now() });
			sse.push({ type: "TEXT_MESSAGE_END", messageId, timestamp: Date.now() });
			sse.push({
				type: "RUN_FINISHED",
				threadId: capturedBody.threadId,
				runId,
				finishReason: "stop",
				timestamp: Date.now(),
			});
			sse.close();
		});

		await waitFor(() => {
			expect(log.textContent).toContain("Hello world!");
			expect(getByRole("button", { name: "Send" })).toBeTruthy();
			expect(queryByRole("button", { name: "Stop" })).toBeNull();
		});
		expect(capturedSignal?.aborted).toBe(false);
	});

	it("stops an in-flight reply on Esc without closing the panel, then closes on a second Esc", async () => {
		const sse = createControlledSseResponse();
		let capturedSignal: AbortSignal | undefined;

		vi.spyOn(globalThis, "fetch").mockImplementation((_requestInput, init) => {
			capturedSignal = init?.signal ?? undefined;
			return Promise.resolve(sse.response);
		});

		const { getByRole, queryByRole } = render(createElement(KylaChatPanel, { workspaceSlug: "acme" }) as ReactNode);

		fireEvent.click(getByRole("button", { name: "Open Kyla" }));
		const input = getByRole("textbox", { name: "Message Kyla" });
		fireEvent.change(input, { target: { value: "Stream forever" } });
		fireEvent.keyDown(input, { key: "Enter" });

		await waitFor(() => {
			expect(getByRole("button", { name: "Stop" })).toBeTruthy();
		});

		// First Esc stops streaming and keeps panel open.
		fireEvent.keyDown(input, { key: "Escape" });
		await waitFor(() => {
			expect(capturedSignal?.aborted).toBe(true);
			expect(getByRole("button", { name: "Send" })).toBeTruthy();
		});
		expect(getByRole("region", { name: "Kyla" })).toBeTruthy();

		// Second Esc closes the panel now that Kyla is idle.
		fireEvent.keyDown(input, { key: "Escape" });
		expect(queryByRole("region", { name: "Kyla" })).toBeNull();
	});

	it("renders the server's 403 message and falls back to plain-language text for other errors", async () => {
		const responses = [
			() => Promise.resolve(Response.json({ error: "You're no longer a member of this workspace" }, { status: 403 })),
			() => Promise.resolve(Response.json({ error: "Internal DB error" }, { status: 500 })),
		];
		let callIndex = 0;
		vi.spyOn(globalThis, "fetch").mockImplementation(() => {
			const next = responses[callIndex];
			callIndex += 1;
			return next ? next() : Promise.reject(new Error("Network down"));
		});

		const { getByRole } = render(createElement(KylaChatPanel, { workspaceSlug: "acme" }) as ReactNode);

		fireEvent.click(getByRole("button", { name: "Open Kyla" }));
		const input = getByRole("textbox", { name: "Message Kyla" });
		const log = getByRole("log");

		// 403 shows server's exact plain-language message.
		fireEvent.change(input, { target: { value: "Am I still a member?" } });
		fireEvent.keyDown(input, { key: "Enter" });

		await waitFor(() => {
			expect(log.textContent).toContain("You're no longer a member of this workspace");
		});

		// 500 shows generic plain-language error (never internal server message).
		fireEvent.change(input, { target: { value: "Try again" } });
		fireEvent.keyDown(input, { key: "Enter" });

		await waitFor(() => {
			expect(log.textContent).toContain("Kyla couldn't answer. Try again.");
			expect(log.textContent).not.toContain("Internal DB error");
		});
	});
});
