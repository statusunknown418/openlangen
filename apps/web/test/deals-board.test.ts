// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, within } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { applyPendingMoves, computeDealPosition, DealsBoard, type StageColumnRow } from "../src/components/deals-board";

const MEETING_STAGE_RE = /^Meeting booked/;
const PROPOSAL_STAGE_RE = /^Proposal/;
const TRANSLATE_3D_RE = /translate3d\(([-\d.]+)px,\s*([-\d.]+)px/;

interface MockPipeline {
	id: string;
	name: string;
	stages: StageColumnRow[];
}

const mockState = {
	pipeline: undefined as MockPipeline | undefined,
	mutateCalls: [] as Array<{ name: string; args: Record<string, unknown> }>,
	pendingResolvers: [] as Array<{
		resolveClient: (value: { type: string }) => void;
		resolveServer: (value: { type: string; error?: { message?: string } }) => void;
	}>,
};

vi.mock("@rocicorp/zero/react", () => ({
	useZero: () => ({
		mutate: (arg: { name: string; args: Record<string, unknown> }) => {
			mockState.mutateCalls.push(arg);
			let resolveClient!: (value: { type: string }) => void;
			let resolveServer!: (value: { type: string; error?: { message?: string } }) => void;
			const client = new Promise<{ type: string }>((resolve) => {
				resolveClient = resolve;
			});
			const server = new Promise<{ type: string; error?: { message?: string } }>((resolve) => {
				resolveServer = resolve;
			});
			mockState.pendingResolvers.push({ resolveClient, resolveServer });
			return { client, server };
		},
	}),
	useQuery: (query: unknown) => {
		const q = query as { customQueryID?: { name?: string }; name?: string } | undefined;
		const name = q?.customQueryID?.name ?? q?.name ?? "";
		if (name.includes("board")) {
			return [mockState.pipeline, { type: "complete" }] as const;
		}
		if (name.includes("moduleLabels")) {
			return [[], { type: "complete" }] as const;
		}
		return [{ defaultCurrency: "USD" }, { type: "complete" }] as const;
	},
}));

vi.mock("@tanstack/react-router", () => ({
	useHydrated: () => true,
}));

vi.mock("@/components/ui/sidebar", () => ({
	SidebarTrigger: () => createElement("button", { type: "button", "aria-label": "Toggle sidebar" }),
}));

vi.mock("@/components/ui/toast", () => ({
	toastManager: { add: vi.fn() },
}));

vi.mock("@/hooks/use-media-query", () => ({
	useMediaQuery: () => false,
}));

vi.mock("@/zero/queries", () => ({
	dealsModuleLabel: () => "Deals",
	queries: {
		board: () => ({ name: "board" }),
		moduleLabels: () => ({ name: "moduleLabels" }),
		workspaceBySlug: () => ({ name: "workspaceBySlug" }),
	},
}));

vi.mock("@/zero/mutators", () => ({
	mutators: {
		deal: {
			moveToStage: (args: Record<string, unknown>) => ({ name: "deal.moveToStage", args }),
		},
	},
}));

function makeStages(): StageColumnRow[] {
	return [
		{
			id: "stg_meeting",
			name: "Meeting booked",
			position: "a0",
			isMeetingStage: true,
			deals: [
				{
					id: "deal_northstar",
					name: "Northstar",
					amount: 200_000,
					currency: "USD",
					stageId: "stg_meeting",
					position: "a0",
					createdAt: 200,
				},
				{
					id: "deal_tidemaker",
					name: "Tidemaker",
					amount: 150_000,
					currency: "USD",
					stageId: "stg_meeting",
					position: "a1",
					createdAt: 300,
				},
			],
		},
		{
			id: "stg_proposal",
			name: "Proposal",
			position: "a1",
			isMeetingStage: false,
			deals: [
				{
					id: "deal_alpha",
					name: "Alpha",
					amount: 500_000,
					currency: "USD",
					stageId: "stg_proposal",
					position: "a0",
					createdAt: 100,
				},
			],
		},
	];
}

function makeRect(left: number, top: number, width: number, height: number): DOMRect {
	return {
		x: left,
		y: top,
		left,
		top,
		width,
		height,
		right: left + width,
		bottom: top + height,
		toJSON: () => ({}),
	};
}

function installPointerAndLayoutMocks(cardRects: Record<string, (sectionLabel: string) => DOMRect>) {
	const originalPointerEvent = globalThis.PointerEvent;
	if (typeof globalThis.PointerEvent === "undefined") {
		class PolyfillPointerEvent extends MouseEvent {
			isPrimary: boolean;
			pointerId: number;
			constructor(type: string, params: PointerEventInit = {}) {
				super(type, params);
				this.isPrimary = params.isPrimary ?? true;
				this.pointerId = params.pointerId ?? 1;
			}
		}
		globalThis.PointerEvent = PolyfillPointerEvent as unknown as typeof PointerEvent;
	}

	const animateCalls: Array<{ keyframes: Keyframe[] | PropertyIndexedKeyframes | null }> = [];
	const originalAnimate = HTMLElement.prototype.animate;
	HTMLElement.prototype.animate = function mockAnimate(keyframes: Keyframe[] | PropertyIndexedKeyframes | null) {
		animateCalls.push({ keyframes });
		return { onfinish: null } as unknown as Animation;
	};

	const originalGetBoundingClientRect = HTMLElement.prototype.getBoundingClientRect;
	HTMLElement.prototype.getBoundingClientRect = function mockRect() {
		const ariaLabel = this.getAttribute("aria-label") ?? "";
		const dealId = this.getAttribute("data-deal-id");
		if (ariaLabel.startsWith("Meeting booked")) {
			return makeRect(100, 0, 280, 600);
		}
		if (ariaLabel.startsWith("Proposal")) {
			return makeRect(400, 0, 280, 600);
		}
		if (dealId && cardRects[dealId]) {
			const sectionLabel = this.closest("section")?.getAttribute("aria-label") ?? "";
			return cardRects[dealId](sectionLabel);
		}
		let overlayWrapper: HTMLElement | null = null;
		if (this.style.position === "fixed") {
			overlayWrapper = this;
		} else if (this.parentElement?.style.position === "fixed") {
			overlayWrapper = this.parentElement;
		}
		if (overlayWrapper) {
			const baseLeft = Number.parseFloat(overlayWrapper.style.left) || 0;
			const baseTop = Number.parseFloat(overlayWrapper.style.top) || 0;
			const match = TRANSLATE_3D_RE.exec(overlayWrapper.style.transform);
			const dx = match ? Number.parseFloat(match[1] ?? "0") : 0;
			const dy = match ? Number.parseFloat(match[2] ?? "0") : 0;
			return makeRect(baseLeft + dx, baseTop + dy, 260, 64);
		}
		return makeRect(0, 0, 1200, 800);
	};

	const originalGetComputedStyle = window.getComputedStyle.bind(window);
	vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
		const computed = originalGetComputedStyle(el, pseudo);
		if (el instanceof HTMLElement && el.style.position === "fixed") {
			const match = TRANSLATE_3D_RE.exec(el.style.transform);
			if (match) {
				const dx = Number.parseFloat(match[1] ?? "0");
				const dy = Number.parseFloat(match[2] ?? "0");
				return new Proxy(computed, {
					get(target, prop) {
						if (prop === "transform") {
							return `matrix(1, 0, 0, 1, ${dx}, ${dy})`;
						}
						const value = Reflect.get(target, prop);
						return typeof value === "function" ? value.bind(target) : value;
					},
				});
			}
		}
		return computed;
	});

	return {
		animateCalls,
		restore() {
			globalThis.PointerEvent = originalPointerEvent;
			HTMLElement.prototype.animate = originalAnimate;
			HTMLElement.prototype.getBoundingClientRect = originalGetBoundingClientRect;
		},
	};
}

const nextFrame = () =>
	new Promise<void>((resolve) => {
		window.requestAnimationFrame(() => resolve());
	});

afterEach(() => {
	cleanup();
	mockState.pipeline = undefined;
	mockState.mutateCalls = [];
	mockState.pendingResolvers = [];
	vi.restoreAllMocks();
});

describe("computeDealPosition", () => {
	it("generates fractional-indexing keys for empty, start, middle, and end slots", () => {
		const deals = [{ position: "a0" }, { position: "a1" }];
		expect(computeDealPosition([], 0)).toBe("a0");
		expect(computeDealPosition(deals, 0)).toBe("Zz");
		expect(computeDealPosition(deals, 1)).toBe("a0V");
		expect(computeDealPosition(deals, 2)).toBe("a2");
	});

	it("handles duplicate adjacent keys from concurrent drops without throwing", () => {
		const tied = [{ position: "a0" }, { position: "a0" }, { position: "a1" }];
		const key = computeDealPosition(tied, 1);
		expect(key > "a0" && key < "a1").toBe(true);
		expect(computeDealPosition([{ position: "a0" }, { position: "a0" }], 1)).toBe("a1");
	});
});

describe("applyPendingMoves", () => {
	it("places moved deals by ASCII position key order across columns and within a column", () => {
		const stages = makeStages();
		const between = applyPendingMoves(stages, {
			deal_alpha: { stageId: "stg_meeting", position: "a0V" },
		});
		expect(between[0]?.deals.map((d) => d.id)).toEqual(["deal_northstar", "deal_alpha", "deal_tidemaker"]);
		expect(between[1]?.deals).toEqual([]);

		// "Zz" sorts before "a0" in ASCII byte order (COLLATE "C").
		const reordered = applyPendingMoves(stages, {
			deal_tidemaker: { stageId: "stg_meeting", position: "Zz" },
		});
		expect(reordered[0]?.deals.map((d) => d.id)).toEqual(["deal_tidemaker", "deal_northstar"]);
	});

	it("returns the original stages reference when pending moves have already converged", () => {
		const stages = makeStages();
		expect(applyPendingMoves(stages, { deal_alpha: { stageId: "stg_proposal", position: "a0" } })).toBe(stages);
		expect(applyPendingMoves(stages, {})).toBe(stages);
	});
});

describe("DealsBoard drag-and-drop", () => {
	it("shows the 2-dot drop line between cards and drops into that exact slot with DragOverlay animation", async () => {
		mockState.pipeline = { id: "pip_1", name: "Sales", stages: makeStages() };

		const mocks = installPointerAndLayoutMocks({
			deal_northstar: () => makeRect(110, 80, 260, 64),
			deal_tidemaker: () => makeRect(110, 152, 260, 64),
			deal_alpha: (sectionLabel) =>
				sectionLabel.startsWith("Meeting booked") ? makeRect(110, 152, 260, 64) : makeRect(410, 80, 260, 64),
		});

		try {
			const { getByRole, container } = render(
				createElement(DealsBoard, { workspaceId: "ws_1", workspaceSlug: "acme" }) as ReactNode
			);

			const alphaCard = container.querySelector<HTMLButtonElement>('[data-deal-id="deal_alpha"]');
			expect(alphaCard).not.toBeNull();

			// Grab Alpha in Proposal at (420, 100), move past 4px threshold, then hover between
			// Northstar (midpoint 112) and Tidemaker (midpoint 184) at clientY = 148.
			act(() => {
				alphaCard?.dispatchEvent(
					new PointerEvent("pointerdown", {
						bubbles: true,
						button: 0,
						buttons: 1,
						clientX: 420,
						clientY: 100,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});
			act(() => {
				document.dispatchEvent(
					new PointerEvent("pointermove", {
						bubbles: true,
						button: 0,
						buttons: 1,
						clientX: 410,
						clientY: 100,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});
			expect(alphaCard?.className).toContain("opacity-40");
			await act(async () => {
				await nextFrame();
			});
			act(() => {
				document.dispatchEvent(
					new PointerEvent("pointermove", {
						bubbles: true,
						button: 0,
						buttons: 1,
						clientX: 160,
						clientY: 148,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});
			await act(async () => {
				await nextFrame();
			});

			// Drop line with 2 dots + horizontal line renders at top of Tidemaker (between Northstar and Tidemaker).
			const indicator = container.querySelector<HTMLElement>('[data-drop-indicator="top"]');
			expect(indicator).not.toBeNull();
			expect(indicator?.children).toHaveLength(3);
			expect(indicator?.parentElement?.querySelector('[data-deal-id="deal_tidemaker"]')).not.toBeNull();

			// Drop while Zero's async mutation has NOT settled yet.
			act(() => {
				document.dispatchEvent(
					new PointerEvent("pointerup", {
						bubbles: true,
						button: 0,
						buttons: 0,
						clientX: 160,
						clientY: 148,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});

			// Drop indicator clears and Alpha lands between Northstar and Tidemaker immediately.
			expect(container.querySelector("[data-drop-indicator]")).toBeNull();
			const meetingSection = getByRole("region", { name: MEETING_STAGE_RE });
			const proposalSection = getByRole("region", { name: PROPOSAL_STAGE_RE });
			const meetingDealIds = Array.from(meetingSection.querySelectorAll<HTMLElement>("[data-deal-id]")).map(
				(el) => el.dataset.dealId
			);
			expect(meetingDealIds).toEqual(["deal_northstar", "deal_alpha", "deal_tidemaker"]);
			expect(within(proposalSection).queryByText("Alpha")).toBeNull();
			expect(mockState.mutateCalls).toEqual([
				{
					name: "deal.moveToStage",
					args: {
						workspaceId: "ws_1",
						dealId: "deal_alpha",
						stageId: "stg_meeting",
						position: "a0V",
					},
				},
			]);

			// Drop animation targets Alpha's new slot in Meeting booked (110, 152).
			expect(mocks.animateCalls).toHaveLength(1);
			const keyframes = mocks.animateCalls[0]?.keyframes as Array<{ transform: string }>;
			expect(keyframes).toHaveLength(2);
			expect(keyframes[1]?.transform).toBe("translate3d(-300px, 72px, 0) scaleX(1) scaleY(1)");
		} finally {
			mocks.restore();
		}
	});

	it("reorders within the same column and hides the indicator on no-op slots", async () => {
		mockState.pipeline = { id: "pip_1", name: "Sales", stages: makeStages() };

		const mocks = installPointerAndLayoutMocks({
			deal_northstar: () => makeRect(110, 80, 260, 64),
			deal_tidemaker: () => makeRect(110, 152, 260, 64),
			deal_alpha: () => makeRect(410, 80, 260, 64),
		});

		try {
			const { getByRole, container } = render(
				createElement(DealsBoard, { workspaceId: "ws_1", workspaceSlug: "acme" }) as ReactNode
			);

			const tidemakerCard = container.querySelector<HTMLButtonElement>('[data-deal-id="deal_tidemaker"]');
			expect(tidemakerCard).not.toBeNull();

			// Pick up Tidemaker (index 1, y=180) and hover over its own slot (y=160 -> between midpoints 112 and 184).
			act(() => {
				tidemakerCard?.dispatchEvent(
					new PointerEvent("pointerdown", {
						bubbles: true,
						button: 0,
						buttons: 1,
						clientX: 160,
						clientY: 180,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});
			act(() => {
				document.dispatchEvent(
					new PointerEvent("pointermove", {
						bubbles: true,
						button: 0,
						buttons: 1,
						clientX: 160,
						clientY: 160,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});
			await act(async () => {
				await nextFrame();
			});

			// Hovering its own slot is a no-op -> no indicator shown.
			expect(container.querySelector("[data-drop-indicator]")).toBeNull();

			// Move above Northstar's midpoint (y=90 < 112) -> top indicator appears above Northstar.
			act(() => {
				document.dispatchEvent(
					new PointerEvent("pointermove", {
						bubbles: true,
						button: 0,
						buttons: 1,
						clientX: 160,
						clientY: 90,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});
			await act(async () => {
				await nextFrame();
			});

			const indicator = container.querySelector<HTMLElement>('[data-drop-indicator="top"]');
			expect(indicator?.parentElement?.querySelector('[data-deal-id="deal_northstar"]')).not.toBeNull();

			act(() => {
				document.dispatchEvent(
					new PointerEvent("pointerup", {
						bubbles: true,
						button: 0,
						buttons: 0,
						clientX: 160,
						clientY: 90,
						isPrimary: true,
						pointerId: 1,
					})
				);
			});

			const meetingSection = getByRole("region", { name: MEETING_STAGE_RE });
			const meetingDealIds = Array.from(meetingSection.querySelectorAll<HTMLElement>("[data-deal-id]")).map(
				(el) => el.dataset.dealId
			);
			expect(meetingDealIds).toEqual(["deal_tidemaker", "deal_northstar"]);
			expect(mockState.mutateCalls).toEqual([
				{
					name: "deal.moveToStage",
					args: {
						workspaceId: "ws_1",
						dealId: "deal_tidemaker",
						stageId: "stg_meeting",
						position: "Zz",
					},
				},
			]);
		} finally {
			mocks.restore();
		}
	});

	it("supports Shift+ArrowUp/Down keyboard reordering and reverts if the server rejects", async () => {
		mockState.pipeline = { id: "pip_1", name: "Sales", stages: makeStages() };

		const { getByRole, container } = render(
			createElement(DealsBoard, { workspaceId: "ws_1", workspaceSlug: "acme" }) as ReactNode
		);

		const tidemakerCard = container.querySelector<HTMLButtonElement>('[data-deal-id="deal_tidemaker"]');
		expect(tidemakerCard).not.toBeNull();

		// Move Tidemaker up above Northstar with Shift+ArrowUp.
		fireEvent.keyDown(tidemakerCard as HTMLButtonElement, { key: "ArrowUp", shiftKey: true });

		const meetingSection = getByRole("region", { name: MEETING_STAGE_RE });
		const dealIdsAfter = () =>
			Array.from(meetingSection.querySelectorAll<HTMLElement>("[data-deal-id]")).map((el) => el.dataset.dealId);
		expect(dealIdsAfter()).toEqual(["deal_tidemaker", "deal_northstar"]);
		expect(mockState.mutateCalls[0]).toEqual({
			name: "deal.moveToStage",
			args: {
				workspaceId: "ws_1",
				dealId: "deal_tidemaker",
				stageId: "stg_meeting",
				position: "Zz",
			},
		});

		// Server rejects the reorder.
		await act(async () => {
			const [resolver] = mockState.pendingResolvers;
			resolver?.resolveClient({ type: "complete" });
			resolver?.resolveServer({ type: "error", error: { message: "Denied" } });
			await Promise.resolve();
		});

		expect(dealIdsAfter()).toEqual(["deal_northstar", "deal_tidemaker"]);
	});

	it("reverts cross-column keyboard moves if the server rejects", async () => {
		mockState.pipeline = { id: "pip_1", name: "Sales", stages: makeStages() };

		const { getByRole, container } = render(
			createElement(DealsBoard, { workspaceId: "ws_1", workspaceSlug: "acme" }) as ReactNode
		);

		const alphaCard = container.querySelector<HTMLButtonElement>('[data-deal-id="deal_alpha"]');
		expect(alphaCard).not.toBeNull();

		// Move Alpha left via Shift+ArrowLeft from Proposal -> Meeting booked (appended at end -> "a2").
		fireEvent.keyDown(alphaCard as HTMLButtonElement, { key: "ArrowLeft", shiftKey: true });

		expect(within(getByRole("region", { name: MEETING_STAGE_RE })).getByText("Alpha")).toBeTruthy();
		expect(within(getByRole("region", { name: PROPOSAL_STAGE_RE })).queryByText("Alpha")).toBeNull();
		expect(mockState.mutateCalls[0]).toEqual({
			name: "deal.moveToStage",
			args: {
				workspaceId: "ws_1",
				dealId: "deal_alpha",
				stageId: "stg_meeting",
				position: "a2",
			},
		});

		// Server rejects the move.
		await act(async () => {
			const [resolver] = mockState.pendingResolvers;
			resolver?.resolveClient({ type: "complete" });
			resolver?.resolveServer({ type: "error", error: { message: "Denied" } });
			await Promise.resolve();
		});

		expect(within(getByRole("region", { name: PROPOSAL_STAGE_RE })).getByText("Alpha")).toBeTruthy();
		expect(within(getByRole("region", { name: MEETING_STAGE_RE })).queryByText("Alpha")).toBeNull();
	});
});
