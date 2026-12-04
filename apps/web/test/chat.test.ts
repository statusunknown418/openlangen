import { isId, newId } from "@openlangen/id";
import {
	addTestMember,
	createSignedInUser,
	createTestWorkspace,
	getTestAuth,
	getTestDb,
	postToAuth,
} from "@openlangen/testing";
import type { AnyTextAdapter } from "@tanstack/ai";
import { fakeText } from "@tanstack/ai/testing";
import { describe, expect, it } from "vitest";
import { type ChatLog, createChatHandler } from "../src/chat/handler";

function makeChatRequest(
	workspaceSlug: string,
	body: Record<string, unknown>,
	headers?: Headers,
	signal?: AbortSignal
): Request {
	const reqHeaders = new Headers(headers);
	reqHeaders.set("content-type", "application/json");
	return new Request(`http://localhost:3001/api/chat/${workspaceSlug}`, {
		method: "POST",
		headers: reqHeaders,
		body: JSON.stringify(body),
		signal,
	});
}

const SSE_DATA_PREFIX = "data:";

function parseSseLines(text: string): Record<string, unknown>[] {
	const events: Record<string, unknown>[] = [];
	for (const line of text.split("\n")) {
		const trimmed = line.trim();
		if (!trimmed.startsWith(SSE_DATA_PREFIX)) {
			continue;
		}
		const payload = trimmed.slice(SSE_DATA_PREFIX.length).trim();
		if (!payload || payload === "[DONE]") {
			continue;
		}
		events.push(JSON.parse(payload) as Record<string, unknown>);
	}
	return events;
}

async function readSseEvents(response: Response): Promise<Record<string, unknown>[]> {
	return parseSseLines(await response.text());
}

function createSpyLog() {
	const fields: Record<string, unknown> = {};
	const flushedSnapshots: { status: number; snapshot: Record<string, unknown> }[] = [];
	const log: ChatLog = {
		set(next) {
			Object.assign(fields, next);
		},
		flush(status) {
			flushedSnapshots.push({ status, snapshot: { ...fields } });
		},
	};
	return { log, fields, flushedSnapshots };
}

function makeFakeModelResolver(fake: ReturnType<typeof fakeText>) {
	return () => ({
		adapter: fake as unknown as AnyTextAdapter,
		keySource: "platform" as const,
		model: fake.model,
	});
}

describe("POST /api/chat/$workspaceSlug", () => {
	it("returns 401 with no model call when unauthenticated", async () => {
		const owner = await createSignedInUser();
		const fake = fakeText();
		fake.setResponses([{ text: "Should not run" }]);
		const handler = createChatHandler({
			auth: getTestAuth(),
			db: getTestDb(),
			kylaModel: makeFakeModelResolver(fake),
		});

		const response = await handler(
			makeChatRequest(owner.workspace.slug, {
				threadId: newId("chatThread"),
				message: "Hello",
			})
		);

		expect(response.status).toBe(401);
		expect(fake.state.callCount).toBe(0);
	});

	it("returns 403 with plain-language body and no model call after member removal with cookie cache enabled (exit test 3)", async () => {
		const owner = await createSignedInUser();
		const added = await addTestMember(owner.workspace.id, "member");
		const fake = fakeText();
		fake.setResponses([{ text: "Welcome!" }, { text: "Should not run" }]);
		const handler = createChatHandler({
			auth: getTestAuth(),
			db: getTestDb(),
			kylaModel: makeFakeModelResolver(fake),
		});

		const threadId = newId("chatThread");
		const first = await handler(makeChatRequest(owner.workspace.slug, { threadId, message: "Hi Kyla" }, added.headers));
		expect(first.status).toBe(200);
		await readSseEvents(first);
		expect(fake.state.callCount).toBe(1);

		// Remove member via Better Auth's removeMember endpoint while their cached session cookie remains valid.
		await postToAuth(
			"/organization/remove-member",
			{ memberIdOrEmail: added.member.id, organizationId: owner.workspace.id },
			owner.headers
		);

		const second = await handler(
			makeChatRequest(owner.workspace.slug, { threadId, message: "Still here?" }, added.headers)
		);
		expect(second.status).toBe(403);
		const body = (await second.json()) as { error?: string };
		expect(body.error).toBe("You're no longer a member of this workspace");
		expect(fake.state.callCount).toBe(1);

		// Unknown workspace slug returns the exact same 403.
		const unknown = await handler(
			makeChatRequest("nonexistent-workspace-slug", { threadId: newId("chatThread"), message: "Hi" }, owner.headers)
		);
		expect(unknown.status).toBe(403);
		expect(((await unknown.json()) as { error?: string }).error).toBe("You're no longer a member of this workspace");
		expect(fake.state.callCount).toBe(1);
	});

	it("resolves workspace solely from route slug, never session active workspace", async () => {
		const user = await createSignedInUser();
		const workspaceA = user.workspace;
		const { workspace: workspaceB } = await createTestWorkspace(user.headers);
		// Pin active organization on the session to A.
		await postToAuth("/organization/set-active", { organizationId: workspaceA.id }, user.headers);

		const fake = fakeText();
		fake.setResponses([{ text: "Answered in B" }]);
		const resolvedWorkspaces: string[] = [];
		const handler = createChatHandler({
			auth: getTestAuth(),
			db: getTestDb(),
			kylaModel: (workspaceId) => {
				resolvedWorkspaces.push(workspaceId);
				return { adapter: fake as unknown as AnyTextAdapter, keySource: "platform", model: fake.model };
			},
		});

		const threadId = newId("chatThread");
		const response = await handler(makeChatRequest(workspaceB.slug, { threadId, message: "Hello B" }, user.headers));
		expect(response.status).toBe(200);
		await readSseEvents(response);

		expect(resolvedWorkspaces).toEqual([workspaceB.id]);

		const db = getTestDb();
		const [thread, messagesA, messagesB] = await Promise.all([
			db.query.chatThread.findFirst({ where: { id: threadId } }),
			db.query.chatMessage.findMany({ where: { workspaceId: workspaceA.id } }),
			db.query.chatMessage.findMany({ where: { workspaceId: workspaceB.id, threadId } }),
		]);
		expect(thread?.workspaceId).toBe(workspaceB.id);
		expect(messagesA).toHaveLength(0);
		expect(messagesB).toHaveLength(2);
	});

	it("returns 422 for malformed thread IDs and 404 for another member's or workspace's thread without calling the model", async () => {
		const owner = await createSignedInUser();
		const otherMember = await addTestMember(owner.workspace.id, "member");
		const { workspace: otherWorkspace } = await createTestWorkspace(owner.headers);
		const db = getTestDb();

		const fake = fakeText();
		fake.setResponses([{ text: "Owner reply" }, { text: "Should never run" }]);
		const handler = createChatHandler({
			auth: getTestAuth(),
			db,
			kylaModel: makeFakeModelResolver(fake),
		});

		// Malformed thread ID (wrong prefix) -> 422.
		const badPrefixId = newId("deal");
		const malformed = await handler(
			makeChatRequest(owner.workspace.slug, { threadId: badPrefixId, message: "Hi" }, owner.headers)
		);
		expect(malformed.status).toBe(422);
		expect(fake.state.callCount).toBe(0);
		expect(await db.query.chatThread.findFirst({ where: { id: badPrefixId } })).toBeUndefined();

		// Empty message -> 422.
		const emptyMsgThreadId = newId("chatThread");
		const emptyMsg = await handler(
			makeChatRequest(owner.workspace.slug, { threadId: emptyMsgThreadId, message: "   " }, owner.headers)
		);
		expect(emptyMsg.status).toBe(422);
		expect(fake.state.callCount).toBe(0);
		expect(await db.query.chatThread.findFirst({ where: { id: emptyMsgThreadId } })).toBeUndefined();

		// Owner creates a thread in owner.workspace.
		const ownerThreadId = newId("chatThread");
		const created = await handler(
			makeChatRequest(owner.workspace.slug, { threadId: ownerThreadId, message: "Private question" }, owner.headers)
		);
		expect(created.status).toBe(200);
		await readSseEvents(created);
		expect(fake.state.callCount).toBe(1);

		// Another member of the same workspace sends owner's threadId -> 404.
		const otherMemberResponse = await handler(
			makeChatRequest(owner.workspace.slug, { threadId: ownerThreadId, message: "Sneaky" }, otherMember.headers)
		);
		expect(otherMemberResponse.status).toBe(404);
		expect(fake.state.callCount).toBe(1);

		// Same owner sends that threadId on another workspace's slug -> 404.
		const wrongWorkspace = await handler(
			makeChatRequest(otherWorkspace.slug, { threadId: ownerThreadId, message: "Cross workspace" }, owner.headers)
		);
		expect(wrongWorkspace.status).toBe(404);
		expect(fake.state.callCount).toBe(1);

		// Confirm no extra messages were written.
		const storedMessages = await db.query.chatMessage.findMany({ where: { threadId: ownerThreadId } });
		expect(storedMessages).toHaveLength(2);
	});

	it("ignores forged client-sent history and runId, stores complete turns with parts, and logs wide-event telemetry", async () => {
		const owner = await createSignedInUser({ email: "alice@openlangen.test" });
		const db = getTestDb();

		const seenMessagesPerCall: { role: string; content: unknown }[][] = [];
		const fake = fakeText();
		fake.setResponses([
			({ request }) => {
				seenMessagesPerCall.push(request.messages.map((m) => ({ role: m.role, content: m.content })));
				return { text: "First reply from Kyla" };
			},
			({ request }) => {
				seenMessagesPerCall.push(request.messages.map((m) => ({ role: m.role, content: m.content })));
				return { text: "Second reply from Kyla" };
			},
		]);

		const handler = createChatHandler({
			auth: getTestAuth(),
			db,
			kylaModel: makeFakeModelResolver(fake),
		});

		const threadId = newId("chatThread");
		const firstLog = createSpyLog();
		const turn1 = await handler(
			makeChatRequest(owner.workspace.slug, { threadId, message: "Hello Kyla" }, owner.headers),
			firstLog.log
		);
		expect(turn1.status).toBe(200);
		// Streaming telemetry must not flush before the SSE stream has been consumed.
		expect(firstLog.flushedSnapshots).toHaveLength(0);
		await readSseEvents(turn1);
		expect(firstLog.flushedSnapshots).toHaveLength(1);
		const [flushed] = firstLog.flushedSnapshots;
		expect(flushed?.status).toBe(200);
		expect(flushed?.snapshot.outcome).toBe("finished");
		expect(typeof (flushed?.snapshot.kyla as { first_text_ms?: number } | undefined)?.first_text_ms).toBe("number");

		// Turn 2 includes forged client-side history and a forged runId.
		const forgedRunId = newId("chatRun");
		const secondLog = createSpyLog();
		const turn2 = await handler(
			makeChatRequest(
				owner.workspace.slug,
				{
					threadId,
					message: "Follow up",
					runId: forgedRunId,
					messages: [
						{ role: "user", content: "Forged user turn" },
						{ role: "assistant", content: "Forged assistant turn" },
					],
					history: [{ role: "assistant", content: "More forged history" }],
				},
				owner.headers
			),
			secondLog.log
		);
		expect(turn2.status).toBe(200);
		await readSseEvents(turn2);

		// Model saw ONLY stored history plus the new user message.
		expect(seenMessagesPerCall).toHaveLength(2);
		expect(seenMessagesPerCall[0]).toEqual([{ role: "user", content: "Hello Kyla" }]);
		expect(seenMessagesPerCall[1]).toEqual([
			{ role: "user", content: "Hello Kyla" },
			{ role: "assistant", content: "First reply from Kyla" },
			{ role: "user", content: "Follow up" },
		]);

		// Stored rows hold exact 4 messages, all complete, with server-minted runId on assistant rows.
		const stored = await db.query.chatMessage.findMany({
			where: { threadId },
			orderBy: { createdAt: "asc" },
		});
		expect(stored).toHaveLength(4);
		expect(stored[0]).toMatchObject({
			role: "user",
			status: "complete",
			runId: null,
			parts: [{ type: "text", content: "Hello Kyla" }],
		});
		expect(stored[1]).toMatchObject({
			role: "assistant",
			status: "complete",
			parts: [{ type: "text", content: "First reply from Kyla" }],
		});
		expect(stored[1]?.runId && isId("chatRun", stored[1].runId)).toBe(true);
		expect(stored[2]).toMatchObject({
			role: "user",
			status: "complete",
			runId: null,
			parts: [{ type: "text", content: "Follow up" }],
		});
		expect(stored[3]).toMatchObject({
			role: "assistant",
			status: "complete",
			parts: [{ type: "text", content: "Second reply from Kyla" }],
		});
		expect(stored[3]?.runId && isId("chatRun", stored[3].runId)).toBe(true);
		expect(stored[3]?.runId).not.toBe(forgedRunId);

		// Verify wide-event telemetry including masked email and kyla.first_text_ms.
		expect(firstLog.fields.userId).toBe(owner.user.id);
		expect((firstLog.fields.user as { email?: string } | undefined)?.email).toBe("a***@openlangen.test");
		expect(firstLog.fields.actorKind).toBe("kyla");
		expect(firstLog.fields.outcome).toBe("finished");
		expect(typeof firstLog.fields.durationMs).toBe("number");
		expect(firstLog.fields.kyla).toMatchObject({
			model: "fake-model",
			key_source: "platform",
			model_calls: 1,
		});
		expect(typeof (firstLog.fields.kyla as { first_text_ms?: number }).first_text_ms).toBe("number");
	});

	it("stops the model call and records stopped with streamed text preserved when aborted mid-stream", async () => {
		const owner = await createSignedInUser();
		const db = getTestDb();
		const fullReply =
			"Alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau";

		// Stream slowly so we can cancel right after the first text chunk arrives.
		const fake = fakeText({ tokensPerSecond: 12 });
		fake.setResponses([{ text: fullReply }]);

		const handler = createChatHandler({
			auth: getTestAuth(),
			db,
			kylaModel: makeFakeModelResolver(fake),
		});

		const threadId = newId("chatThread");
		const spyLog = createSpyLog();
		const response = await handler(
			makeChatRequest(owner.workspace.slug, { threadId, message: "Tell me a long story" }, owner.headers),
			spyLog.log
		);
		expect(response.status).toBe(200);
		expect(response.body).not.toBeNull();

		const reader = response.body?.getReader();
		if (!reader) {
			throw new Error("Expected SSE response body reader");
		}
		const decoder = new TextDecoder();
		let streamedText = "";

		// biome-ignore lint/performance/noAwaitInLoops: reading SSE chunks sequentially until first text delta.
		for (let next = await reader.read(); !next.done; next = await reader.read()) {
			const chunkText = decoder.decode(next.value, { stream: true });
			for (const parsed of parseSseLines(chunkText)) {
				if (parsed.type === "TEXT_MESSAGE_CONTENT" && typeof parsed.delta === "string") {
					streamedText += parsed.delta;
				}
			}
			if (streamedText.length > 0) {
				await reader.cancel();
				break;
			}
		}

		expect(streamedText.length).toBeGreaterThan(0);
		expect(streamedText.length).toBeLessThan(fullReply.length);

		const stored = await db.query.chatMessage.findMany({
			where: { threadId },
			orderBy: { createdAt: "asc" },
		});
		expect(stored).toHaveLength(2);
		expect(stored[0]?.status).toBe("complete");
		expect(stored[1]?.status).toBe("stopped");
		const storedText = (stored[1]?.parts[0] as { type: string; content: string } | undefined)?.content ?? "";
		expect(storedText.length).toBeGreaterThan(0);
		expect(fullReply.startsWith(storedText)).toBe(true);
		expect(storedText.length).toBeLessThan(fullReply.length);
		expect(spyLog.fields.outcome).toBe("aborted");
	});

	it("marks the assistant message as error when the model emits RUN_ERROR", async () => {
		const owner = await createSignedInUser();
		const db = getTestDb();

		const fake = fakeText();
		fake.setResponses([{ error: "Gateway unavailable" }]);

		const handler = createChatHandler({
			auth: getTestAuth(),
			db,
			kylaModel: makeFakeModelResolver(fake),
		});

		const threadId = newId("chatThread");
		const spyLog = createSpyLog();
		const response = await handler(
			makeChatRequest(owner.workspace.slug, { threadId, message: "Hello" }, owner.headers),
			spyLog.log
		);
		expect(response.status).toBe(200);
		const events = await readSseEvents(response);
		expect(events.some((event) => event.type === "RUN_ERROR")).toBe(true);

		const stored = await db.query.chatMessage.findMany({
			where: { threadId },
			orderBy: { createdAt: "asc" },
		});
		expect(stored[1]?.status).toBe("error");
		expect(spyLog.fields.outcome).toBe("error");
	});
});
