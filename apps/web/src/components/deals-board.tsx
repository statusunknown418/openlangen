import {
	type Announcements,
	type CollisionDetection,
	DndContext,
	type DragEndEvent,
	type DragMoveEvent,
	type DragOverEvent,
	DragOverlay,
	type DragStartEvent,
	type DropAnimation,
	defaultDropAnimationSideEffects,
	PointerSensor,
	pointerWithin,
	rectIntersection,
	useDraggable,
	useDroppable,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { useQuery, useZero } from "@rocicorp/zero/react";
import { useHydrated } from "@tanstack/react-router";
import { generateKeyBetween } from "fractional-indexing";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { KylaChatPanel } from "@/components/kyla-chat-panel";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { toastManager } from "@/components/ui/toast";
import { useMediaQuery } from "@/hooks/use-media-query";
import { formatMoney, formatStageTotals, resolveLocale } from "@/lib/money";
import { cn } from "@/lib/utils";
import { mutators } from "@/zero/mutators";
import { dealsModuleLabel, queries } from "@/zero/queries";

const SKELETON_DELAY_MS = 100;
const SKELETON_COLUMNS = ["col-1", "col-2", "col-3", "col-4", "col-5"] as const;
const MOVE_FALLBACK_ERROR = "You don't have permission to move deals in this workspace.";

const DROP_ANIMATION: DropAnimation = {
	duration: 180,
	easing: "cubic-bezier(0.2, 0, 0, 1)",
	sideEffects: defaultDropAnimationSideEffects({
		styles: {
			active: {
				opacity: "0",
			},
		},
	}),
};

const boardCollisionDetection: CollisionDetection = (args) => {
	const pointerCollisions = pointerWithin(args);
	if (pointerCollisions.length > 0) {
		return pointerCollisions;
	}
	return rectIntersection(args);
};

interface PendingMove {
	position: string;
	stageId: string;
	token: number;
}

interface DropTarget {
	index: number;
	stageId: string;
}

async function reportMoveFailure(serverResult: Promise<{ type: string; error?: { message?: string } }>) {
	try {
		const result = await serverResult;
		if (result.type === "error") {
			toastManager.add({
				type: "error",
				title: result.error?.message || MOVE_FALLBACK_ERROR,
			});
		}
	} catch {
		toastManager.add({ type: "error", title: "Couldn't save your change. Try again." });
	}
}

export interface DealCardRow {
	amount: number;
	createdAt: number;
	currency: string;
	id: string;
	name: string;
	position: string;
	stageId: string;
}

export interface StageColumnRow {
	deals: readonly DealCardRow[];
	id: string;
	isMeetingStage: boolean;
	name: string;
	position: string;
}

function compareDeals(a: DealCardRow, b: DealCardRow): number {
	if (a.position < b.position) {
		return -1;
	}
	if (a.position > b.position) {
		return 1;
	}
	if (a.id < b.id) {
		return -1;
	}
	if (a.id > b.id) {
		return 1;
	}
	return 0;
}

export function computeDealPosition(deals: readonly Pick<DealCardRow, "position">[], targetIndex: number): string {
	const clamped = Math.max(0, Math.min(targetIndex, deals.length));
	const before = deals[clamped - 1]?.position ?? null;
	const after = deals[clamped]?.position ?? null;
	if (before !== null && after !== null && before >= after) {
		for (let i = clamped + 1; i < deals.length; i += 1) {
			const candidate = deals[i]?.position;
			if (candidate !== undefined && candidate > before) {
				return generateKeyBetween(before, candidate);
			}
		}
		return generateKeyBetween(before, null);
	}
	return generateKeyBetween(before, after);
}

export function findDropIndex(
	deals: readonly Pick<DealCardRow, "id">[],
	pointerY: number | null,
	getCardRect: (dealId: string) => DOMRect | null
): number {
	if (pointerY === null || deals.length === 0) {
		return deals.length;
	}
	for (let i = 0; i < deals.length; i += 1) {
		const deal = deals[i];
		if (!deal) {
			continue;
		}
		const rect = getCardRect(deal.id);
		if (!rect || rect.height === 0) {
			continue;
		}
		if (pointerY < rect.top + rect.height / 2) {
			return i;
		}
	}
	return deals.length;
}

export function isNoOpDrop(
	activeDeal: Pick<DealCardRow, "id" | "stageId">,
	targetStage: StageColumnRow,
	slotIndex: number
): boolean {
	if (activeDeal.stageId !== targetStage.id) {
		return false;
	}
	const activeIndex = targetStage.deals.findIndex((deal) => deal.id === activeDeal.id);
	return activeIndex >= 0 && (slotIndex === activeIndex || slotIndex === activeIndex + 1);
}

function getDragPointerY(
	originY: number | null,
	deltaY: number,
	translatedRect: { top: number; height: number } | null
): number | null {
	if (originY !== null) {
		return originY + deltaY;
	}
	if (translatedRect) {
		return translatedRect.top + translatedRect.height / 2;
	}
	return null;
}

export function applyPendingMoves(
	stages: readonly StageColumnRow[],
	pendingMoves: Readonly<Record<string, { position: string; stageId: string }>>
): readonly StageColumnRow[] {
	if (Object.keys(pendingMoves).length === 0) {
		return stages;
	}

	const stageIds = new Set(stages.map((stage) => stage.id));
	const movedDealsByTarget = new Map<string, DealCardRow[]>();
	const movedDealIds = new Set<string>();

	for (const stage of stages) {
		for (const deal of stage.deals) {
			const pending = pendingMoves[deal.id];
			if (
				!(pending && stageIds.has(pending.stageId)) ||
				(pending.stageId === stage.id && pending.position === deal.position)
			) {
				continue;
			}
			movedDealIds.add(deal.id);
			const bucket = movedDealsByTarget.get(pending.stageId) ?? [];
			bucket.push({ ...deal, position: pending.position, stageId: pending.stageId });
			movedDealsByTarget.set(pending.stageId, bucket);
		}
	}

	if (movedDealIds.size === 0) {
		return stages;
	}

	return stages.map((stage) => {
		const incoming = movedDealsByTarget.get(stage.id);
		const hadOutgoing = stage.deals.some((deal) => movedDealIds.has(deal.id));
		if (!(incoming || hadOutgoing)) {
			return stage;
		}
		const remaining = hadOutgoing ? stage.deals.filter((deal) => !movedDealIds.has(deal.id)) : stage.deals;
		const deals = incoming ? [...remaining, ...incoming].sort(compareDeals) : remaining;
		return { ...stage, deals };
	});
}

function DropIndicator({ edge }: { edge: "top" | "bottom" | "empty" }) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"pointer-events-none z-10 flex items-center",
				edge === "empty" ? "relative h-2 w-full" : "absolute inset-x-0",
				edge === "top" && "-top-1 -translate-y-1/2",
				edge === "bottom" && "-bottom-1 translate-y-1/2"
			)}
			data-drop-indicator={edge}
		>
			<span className="size-2 shrink-0 rounded-full bg-info forced-colors:bg-[Highlight]" />
			<span className="h-0.5 flex-1 bg-info forced-colors:bg-[Highlight]" />
			<span className="size-2 shrink-0 rounded-full bg-info forced-colors:bg-[Highlight]" />
		</div>
	);
}

function DealCard({
	deal,
	formattedAmount,
	isDraggingOverlay = false,
	onMoveByStageOffset,
	onReorderInStage,
	registerCardNode,
}: {
	deal: DealCardRow;
	formattedAmount: string;
	isDraggingOverlay?: boolean;
	onMoveByStageOffset?: (deal: DealCardRow, delta: -1 | 1) => void;
	onReorderInStage?: (deal: DealCardRow, delta: -1 | 1) => void;
	registerCardNode?: (dealId: string, node: HTMLButtonElement | null) => void;
}) {
	const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
		id: deal.id,
		disabled: isDraggingOverlay,
		data: { deal },
	});

	const handleRef = useCallback(
		(node: HTMLButtonElement | null) => {
			setNodeRef(node);
			registerCardNode?.(deal.id, node);
		},
		[deal.id, registerCardNode, setNodeRef]
	);

	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLButtonElement>) => {
			if (!event.shiftKey) {
				return;
			}
			if (event.key === "ArrowLeft" && onMoveByStageOffset) {
				event.preventDefault();
				onMoveByStageOffset(deal, -1);
			} else if (event.key === "ArrowRight" && onMoveByStageOffset) {
				event.preventDefault();
				onMoveByStageOffset(deal, 1);
			} else if (event.key === "ArrowUp" && onReorderInStage) {
				event.preventDefault();
				onReorderInStage(deal, -1);
			} else if (event.key === "ArrowDown" && onReorderInStage) {
				event.preventDefault();
				onReorderInStage(deal, 1);
			}
		},
		[deal, onMoveByStageOffset, onReorderInStage]
	);

	// Omit redundant role/tabIndex from dnd-kit attributes on native <button>.
	const { role: _role, tabIndex: _tabIndex, ...ariaAttrs } = attributes;

	return (
		<button
			{...(isDraggingOverlay ? {} : ariaAttrs)}
			{...(isDraggingOverlay ? {} : listeners)}
			aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight Shift+ArrowUp Shift+ArrowDown"
			aria-label={`${deal.name}, ${formattedAmount}`}
			className={cn(
				"flex w-full cursor-grab select-none flex-col gap-1.5 rounded-lg border border-border bg-card p-3 text-left shadow-xs transition-[box-shadow,border-color] hover:border-ring/50 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:cursor-grabbing",
				isDragging && !isDraggingOverlay && "opacity-40",
				isDraggingOverlay && "cursor-grabbing shadow-md ring-2 ring-ring"
			)}
			data-deal-id={isDraggingOverlay ? undefined : deal.id}
			onKeyDown={isDraggingOverlay ? undefined : handleKeyDown}
			ref={isDraggingOverlay ? undefined : handleRef}
			type="button"
		>
			<span className="truncate font-medium text-card-foreground text-sm">{deal.name}</span>
			<span className="font-mono text-muted-foreground text-xs tabular-nums">{formattedAmount}</span>
		</button>
	);
}

function StageColumn({
	defaultCurrency,
	dropIndicatorIndex,
	locale,
	onListScroll,
	onMoveByStageOffset,
	onReorderInStage,
	registerCardNode,
	stage,
}: {
	defaultCurrency: string;
	dropIndicatorIndex: number | null;
	locale: string;
	onListScroll: (stageId: string) => void;
	onMoveByStageOffset: (deal: DealCardRow, delta: -1 | 1) => void;
	onReorderInStage: (deal: DealCardRow, delta: -1 | 1) => void;
	registerCardNode: (dealId: string, node: HTMLButtonElement | null) => void;
	stage: StageColumnRow;
}) {
	const { isOver, setNodeRef } = useDroppable({ id: stage.id });
	const handleScroll = useCallback(() => {
		onListScroll(stage.id);
	}, [onListScroll, stage.id]);
	const count = stage.deals.length;
	const dealsText = `${count} ${count === 1 ? "deal" : "deals"}`;
	const regionLabel = stage.isMeetingStage ? `${stage.name}, Meeting, ${dealsText}` : `${stage.name}, ${dealsText}`;
	const totals = formatStageTotals(stage.deals, locale, defaultCurrency);

	return (
		<section
			aria-label={regionLabel}
			className={cn(
				"flex h-full w-72 shrink-0 flex-col rounded-xl border border-border/70 bg-muted/30 transition-colors",
				isOver && "border-ring bg-accent/40"
			)}
			ref={setNodeRef}
		>
			<header className="flex flex-col gap-1 border-border/60 border-b px-3.5 py-3">
				<div className="flex items-center justify-between gap-2">
					<div className="flex min-w-0 items-center gap-2">
						<h2 className="truncate font-semibold text-foreground text-sm">{stage.name}</h2>
						{stage.isMeetingStage ? (
							<Badge className="shrink-0" variant="secondary">
								Meeting
							</Badge>
						) : null}
					</div>
					<span className="shrink-0 font-mono text-muted-foreground text-xs tabular-nums">{count}</span>
				</div>
				<p className="min-h-4 truncate font-mono text-muted-foreground text-xs tabular-nums">{totals || "\u00A0"}</p>
			</header>
			<div
				className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-y-contain p-2.5 pb-3"
				onScroll={handleScroll}
			>
				{count === 0 && dropIndicatorIndex === 0 ? <DropIndicator edge="empty" /> : null}
				{stage.deals.map((deal, index) => (
					<div className="relative" key={deal.id}>
						{dropIndicatorIndex === index ? <DropIndicator edge="top" /> : null}
						<DealCard
							deal={deal}
							formattedAmount={formatMoney(deal.amount, deal.currency, locale)}
							onMoveByStageOffset={onMoveByStageOffset}
							onReorderInStage={onReorderInStage}
							registerCardNode={registerCardNode}
						/>
						{index === count - 1 && dropIndicatorIndex === count ? <DropIndicator edge="bottom" /> : null}
					</div>
				))}
			</div>
		</section>
	);
}

function BoardSkeleton() {
	return (
		<section
			aria-busy="true"
			aria-label="Loading deals board"
			className="flex min-h-0 flex-1 gap-4 overflow-x-auto p-4"
		>
			{SKELETON_COLUMNS.map((key) => (
				<div
					className="flex w-72 shrink-0 flex-col gap-3 rounded-xl border border-border/60 bg-muted/20 p-3.5"
					key={key}
				>
					<Skeleton className="h-5 w-32" />
					<Skeleton className="h-4 w-24" />
					<div className="mt-2 flex flex-col gap-2">
						<Skeleton className="h-16 w-full rounded-lg" />
						<Skeleton className="h-16 w-full rounded-lg" />
					</div>
				</div>
			))}
		</section>
	);
}

export function DealsBoard({ workspaceId, workspaceSlug }: { workspaceId: string; workspaceSlug: string }) {
	const zero = useZero();
	const hydrated = useHydrated();
	const locale = hydrated ? resolveLocale() : "en-US";

	const [pipeline, pipelineResult] = useQuery(queries.board({ workspaceId }));
	const [labels] = useQuery(queries.moduleLabels({ workspaceId }));
	const [workspaceRow] = useQuery(queries.workspaceBySlug({ slug: workspaceSlug }));

	const dealsLabel = dealsModuleLabel(labels);
	const defaultCurrency = workspaceRow?.defaultCurrency ?? "USD";

	const [showSkeleton, setShowSkeleton] = useState(false);
	const [activeDealId, setActiveDealId] = useState<string | null>(null);
	const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);
	const [announcement, setAnnouncement] = useState("");
	const [pendingMoves, setPendingMoves] = useState<Record<string, PendingMove>>({});
	const moveTokenRef = useRef(0);
	const cardNodesRef = useRef(new Map<string, HTMLButtonElement>());
	const dragOriginYRef = useRef<number | null>(null);
	const lastPointerYRef = useRef<number | null>(null);
	const lastOverStageIdRef = useRef<string | null>(null);
	const reducedMotion = useMediaQuery("(prefers-reduced-motion: reduce)");

	const registerCardNode = useCallback((dealId: string, node: HTMLButtonElement | null) => {
		if (node) {
			cardNodesRef.current.set(dealId, node);
		} else {
			cardNodesRef.current.delete(dealId);
		}
	}, []);

	const getCardRect = useCallback(
		(dealId: string): DOMRect | null => cardNodesRef.current.get(dealId)?.getBoundingClientRect() ?? null,
		[]
	);

	// Only show column skeletons if initial sync takes longer than 100 ms.
	useEffect(() => {
		if (pipeline || pipelineResult.type === "complete") {
			setShowSkeleton(false);
			return;
		}
		const timer = window.setTimeout(() => setShowSkeleton(true), SKELETON_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [pipeline, pipelineResult.type]);

	const rawStages: readonly StageColumnRow[] = pipeline?.stages ?? [];

	// Clear optimistic entries once Zero's synced query catches up (or the deal disappears).
	useEffect(() => {
		const rawDealById = new Map<string, { position: string; stageId: string }>();
		for (const stage of rawStages) {
			for (const deal of stage.deals) {
				rawDealById.set(deal.id, { position: deal.position, stageId: stage.id });
			}
		}
		setPendingMoves((prev) => {
			if (Object.keys(prev).length === 0) {
				return prev;
			}
			let changed = false;
			const next: Record<string, PendingMove> = {};
			for (const [dealId, pending] of Object.entries(prev)) {
				const current = rawDealById.get(dealId);
				if (current === undefined || (current.stageId === pending.stageId && current.position === pending.position)) {
					changed = true;
				} else {
					next[dealId] = pending;
				}
			}
			return changed ? next : prev;
		});
	}, [rawStages]);

	const stages = useMemo(() => applyPendingMoves(rawStages, pendingMoves), [rawStages, pendingMoves]);

	const clearPendingMove = useCallback((dealId: string, token: number) => {
		setPendingMoves((prev) => {
			if (prev[dealId]?.token !== token) {
				return prev;
			}
			const { [dealId]: _, ...rest } = prev;
			return rest;
		});
	}, []);

	const { dealsById, stageById } = useMemo(() => {
		const dMap = new Map<string, DealCardRow>();
		const sMap = new Map<string, StageColumnRow>();
		for (const stage of stages) {
			sMap.set(stage.id, stage);
			for (const deal of stage.deals) {
				dMap.set(deal.id, deal);
			}
		}
		return { dealsById: dMap, stageById: sMap };
	}, [stages]);

	const sensors = useSensors(
		useSensor(PointerSensor, {
			activationConstraint: { distance: 4 },
		})
	);

	const moveDeal = useCallback(
		(
			deal: DealCardRow,
			targetStage: StageColumnRow,
			position: string,
			preserveFocus: boolean,
			customAnnouncement?: string
		) => {
			if (deal.stageId === targetStage.id && deal.position === position) {
				return;
			}
			// Apply synchronously in the same React batch as dnd-kit's DragEnd so
			// DragOverlay measures the card in its destination slot instead of flying back.
			moveTokenRef.current += 1;
			const token = moveTokenRef.current;
			setPendingMoves((prev) => ({
				...prev,
				[deal.id]: { position, stageId: targetStage.id, token },
			}));
			const write = zero.mutate(
				mutators.deal.moveToStage({
					workspaceId,
					dealId: deal.id,
					stageId: targetStage.id,
					position,
				})
			);
			setAnnouncement(customAnnouncement ?? `Moved ${deal.name} to ${targetStage.name}`);
			if (preserveFocus) {
				window.requestAnimationFrame(() => {
					const button = cardNodesRef.current.get(deal.id);
					button?.scrollIntoView?.({ block: "nearest", inline: "nearest" });
					button?.focus({ preventScroll: true });
				});
			}
			write.client
				.then((result) => {
					if (result.type === "error") {
						clearPendingMove(deal.id, token);
					}
				})
				.catch(() => {
					clearPendingMove(deal.id, token);
				});
			reportMoveFailure(write.server).finally(() => {
				clearPendingMove(deal.id, token);
			});
		},
		[clearPendingMove, workspaceId, zero]
	);

	const handleMoveByStageOffset = useCallback(
		(deal: DealCardRow, delta: -1 | 1) => {
			const currentIndex = stages.findIndex((s) => s.id === deal.stageId);
			if (currentIndex < 0) {
				return;
			}
			const targetStage = stages[currentIndex + delta];
			if (!targetStage) {
				return;
			}
			const nextPosition = computeDealPosition(targetStage.deals, targetStage.deals.length);
			moveDeal(deal, targetStage, nextPosition, true);
		},
		[moveDeal, stages]
	);

	const handleReorderInStage = useCallback(
		(deal: DealCardRow, delta: -1 | 1) => {
			const currentStage = stageById.get(deal.stageId);
			if (!currentStage) {
				return;
			}
			const currentIndex = currentStage.deals.findIndex((d) => d.id === deal.id);
			if (currentIndex < 0) {
				return;
			}
			const newIndex = currentIndex + delta;
			if (newIndex < 0 || newIndex >= currentStage.deals.length) {
				return;
			}
			const targetSlotIndex = delta === -1 ? currentIndex - 1 : currentIndex + 2;
			const nextPosition = computeDealPosition(currentStage.deals, targetSlotIndex);
			const nextRank = newIndex + 1;
			moveDeal(
				deal,
				currentStage,
				nextPosition,
				true,
				`Moved ${deal.name} to position ${nextRank} of ${currentStage.deals.length} in ${currentStage.name}`
			);
		},
		[moveDeal, stageById]
	);

	const resolveDropTarget = useCallback(
		(dealId: string, overStageId: string | null, pointerY: number | null): DropTarget | null => {
			if (!overStageId) {
				return null;
			}
			const activeDeal = dealsById.get(dealId);
			const targetStage = stageById.get(overStageId);
			if (!(activeDeal && targetStage)) {
				return null;
			}
			const slotIndex = findDropIndex(targetStage.deals, pointerY, getCardRect);
			if (isNoOpDrop(activeDeal, targetStage, slotIndex)) {
				return null;
			}
			return { index: slotIndex, stageId: targetStage.id };
		},
		[dealsById, getCardRect, stageById]
	);

	const updateDropTarget = useCallback((next: DropTarget | null) => {
		setDropTarget((prev) => {
			if (prev?.stageId === next?.stageId && prev?.index === next?.index) {
				return prev;
			}
			return next;
		});
	}, []);

	const handleListScroll = useCallback(
		(stageId: string) => {
			if (!(activeDealId && lastOverStageIdRef.current === stageId)) {
				return;
			}
			updateDropTarget(resolveDropTarget(activeDealId, stageId, lastPointerYRef.current));
		},
		[activeDealId, resolveDropTarget, updateDropTarget]
	);

	const handleDragStart = useCallback((event: DragStartEvent) => {
		const activator = event.activatorEvent;
		dragOriginYRef.current =
			activator && "clientY" in activator && typeof activator.clientY === "number" ? activator.clientY : null;
		lastPointerYRef.current = dragOriginYRef.current;
		lastOverStageIdRef.current = null;
		setActiveDealId(String(event.active.id));
		setDropTarget(null);
	}, []);

	const handleDragUpdate = useCallback(
		(event: DragMoveEvent | DragOverEvent) => {
			const overStageId = event.over ? String(event.over.id) : null;
			const pointerY = getDragPointerY(dragOriginYRef.current, event.delta.y, event.active.rect.current.translated);
			lastOverStageIdRef.current = overStageId;
			lastPointerYRef.current = pointerY;
			updateDropTarget(resolveDropTarget(String(event.active.id), overStageId, pointerY));
		},
		[resolveDropTarget, updateDropTarget]
	);

	const clearDragState = useCallback(() => {
		dragOriginYRef.current = null;
		lastPointerYRef.current = null;
		lastOverStageIdRef.current = null;
		setActiveDealId(null);
		setDropTarget(null);
	}, []);

	const handleDragEnd = useCallback(
		(event: DragEndEvent) => {
			const { active, over, delta } = event;
			const overStageId = over ? String(over.id) : null;
			const pointerY = getDragPointerY(dragOriginYRef.current, delta.y, active.rect.current.translated);
			const deal = dealsById.get(String(active.id));
			const resolved = resolveDropTarget(String(active.id), overStageId, pointerY);
			clearDragState();
			if (!(deal && resolved)) {
				return;
			}
			const targetStage = stageById.get(resolved.stageId);
			if (!targetStage) {
				return;
			}
			const nextPosition = computeDealPosition(targetStage.deals, resolved.index);
			const isSameStage = deal.stageId === targetStage.id;
			const finalAnnouncement = isSameStage
				? `Reordered ${deal.name} in ${targetStage.name}`
				: `Moved ${deal.name} to ${targetStage.name}`;
			moveDeal(deal, targetStage, nextPosition, false, finalAnnouncement);
		},
		[clearDragState, dealsById, moveDeal, resolveDropTarget, stageById]
	);

	const dndAnnouncements = useMemo<Announcements>(
		() => ({
			onDragStart({ active }) {
				const deal = dealsById.get(String(active.id));
				return deal ? `Picked up ${deal.name}.` : "Picked up deal.";
			},
			onDragOver({ active, over }) {
				const deal = dealsById.get(String(active.id));
				const stage = over ? stageById.get(String(over.id)) : undefined;
				if (deal && stage) {
					return `${deal.name} is over ${stage.name}.`;
				}
			},
			onDragEnd({ active, over }) {
				const deal = dealsById.get(String(active.id));
				const stage = over ? stageById.get(String(over.id)) : undefined;
				if (deal && stage) {
					return deal.stageId === stage.id
						? `Dropped ${deal.name} in ${stage.name}.`
						: `Moved ${deal.name} to ${stage.name}.`;
				}
				return deal ? `${deal.name} was dropped.` : "Deal dropped.";
			},
			onDragCancel({ active }) {
				const deal = dealsById.get(String(active.id));
				return deal ? `Dragging ${deal.name} was cancelled.` : "Dragging was cancelled.";
			},
		}),
		[dealsById, stageById]
	);

	const activeDeal = activeDealId ? dealsById.get(activeDealId) : undefined;
	const kylaLabelContext = useMemo(() => {
		const dealNames = new Map<string, string>();
		for (const [id, item] of dealsById) {
			dealNames.set(id, item.name);
		}
		const stageNames = new Map<string, string>();
		for (const [id, item] of stageById) {
			stageNames.set(id, item.name);
		}
		return {
			dealNames,
			stageNames,
			moduleLabels: { deals: dealsLabel },
		};
	}, [dealsById, dealsLabel, stageById]);

	return (
		<main
			className={cn(
				"relative flex h-svh min-w-0 flex-1 flex-col overflow-hidden",
				activeDealId && "cursor-grabbing [&_*]:cursor-grabbing"
			)}
		>
			<header className="flex shrink-0 items-center gap-3 border-border/60 border-b px-4 py-3">
				<SidebarTrigger />
				<h1 className="truncate font-semibold text-base tracking-tight">{dealsLabel}</h1>
				{pipeline?.name ? <span className="truncate text-muted-foreground text-sm">{pipeline.name}</span> : null}
			</header>

			<div aria-atomic="true" aria-live="polite" className="sr-only">
				{announcement}
			</div>

			{!pipeline && showSkeleton ? <BoardSkeleton /> : null}

			{pipeline ? (
				<DndContext
					accessibility={{ announcements: dndAnnouncements }}
					collisionDetection={boardCollisionDetection}
					onDragCancel={clearDragState}
					onDragEnd={handleDragEnd}
					onDragMove={handleDragUpdate}
					onDragOver={handleDragUpdate}
					onDragStart={handleDragStart}
					sensors={sensors}
				>
					<div className="flex min-h-0 flex-1 gap-4 overflow-x-auto overscroll-x-contain p-4">
						{stages.map((stage) => (
							<StageColumn
								defaultCurrency={defaultCurrency}
								dropIndicatorIndex={dropTarget?.stageId === stage.id ? dropTarget.index : null}
								key={stage.id}
								locale={locale}
								onListScroll={handleListScroll}
								onMoveByStageOffset={handleMoveByStageOffset}
								onReorderInStage={handleReorderInStage}
								registerCardNode={registerCardNode}
								stage={stage}
							/>
						))}
					</div>
					<DragOverlay dropAnimation={reducedMotion ? null : DROP_ANIMATION}>
						{activeDeal ? (
							<DealCard
								deal={activeDeal}
								formattedAmount={formatMoney(activeDeal.amount, activeDeal.currency, locale)}
								isDraggingOverlay
							/>
						) : null}
					</DragOverlay>
				</DndContext>
			) : null}

			<KylaChatPanel labelContext={kylaLabelContext} workspaceSlug={workspaceSlug} />
		</main>
	);
}
