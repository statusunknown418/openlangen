import {
	type Announcements,
	DndContext,
	type DragEndEvent,
	DragOverlay,
	type DragStartEvent,
	PointerSensor,
	useDraggable,
	useDroppable,
	useSensor,
	useSensors,
} from "@dnd-kit/core";
import { useQuery, useZero } from "@rocicorp/zero/react";
import { useHydrated } from "@tanstack/react-router";
import { type KeyboardEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Badge } from "@/components/ui/badge";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { toastManager } from "@/components/ui/toast";
import { formatMoney, formatStageTotals, resolveLocale } from "@/lib/money";
import { cn } from "@/lib/utils";
import { mutators } from "@/zero/mutators";
import { dealsModuleLabel, queries } from "@/zero/queries";

const SKELETON_DELAY_MS = 100;
const SKELETON_COLUMNS = ["col-1", "col-2", "col-3", "col-4", "col-5"] as const;
const MOVE_FALLBACK_ERROR = "You don't have permission to move deals in this workspace.";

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

interface DealCardRow {
	amount: number;
	currency: string;
	id: string;
	name: string;
	stageId: string;
}

interface StageColumnRow {
	deals: readonly DealCardRow[];
	id: string;
	isMeetingStage: boolean;
	name: string;
	position: string;
}

function DealCard({
	deal,
	formattedAmount,
	isDraggingOverlay = false,
	onMoveByOffset,
}: {
	deal: DealCardRow;
	formattedAmount: string;
	isDraggingOverlay?: boolean;
	onMoveByOffset?: (deal: DealCardRow, delta: -1 | 1) => void;
}) {
	const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
		id: deal.id,
		disabled: isDraggingOverlay,
		data: { deal },
	});

	const handleKeyDown = useCallback(
		(event: KeyboardEvent<HTMLButtonElement>) => {
			if (!(onMoveByOffset && event.shiftKey)) {
				return;
			}
			if (event.key === "ArrowLeft") {
				event.preventDefault();
				onMoveByOffset(deal, -1);
			} else if (event.key === "ArrowRight") {
				event.preventDefault();
				onMoveByOffset(deal, 1);
			}
		},
		[deal, onMoveByOffset]
	);

	// Omit redundant role/tabIndex from dnd-kit attributes on native <button>.
	const { role: _role, tabIndex: _tabIndex, ...ariaAttrs } = attributes;

	return (
		<button
			{...(isDraggingOverlay ? {} : ariaAttrs)}
			{...(isDraggingOverlay ? {} : listeners)}
			aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight"
			aria-label={`${deal.name}, ${formattedAmount}`}
			className={cn(
				"flex w-full cursor-grab flex-col gap-1.5 rounded-lg border border-border bg-card p-3 text-left shadow-xs transition-[box-shadow,border-color,opacity] hover:border-ring/50 focus-visible:outline-2 focus-visible:outline-ring focus-visible:outline-offset-2 active:cursor-grabbing",
				isDragging && !isDraggingOverlay && "opacity-40",
				isDraggingOverlay && "cursor-grabbing shadow-md ring-2 ring-ring"
			)}
			data-deal-id={isDraggingOverlay ? undefined : deal.id}
			onKeyDown={isDraggingOverlay ? undefined : handleKeyDown}
			ref={isDraggingOverlay ? undefined : setNodeRef}
			type="button"
		>
			<span className="truncate font-medium text-card-foreground text-sm">{deal.name}</span>
			<span className="font-mono text-muted-foreground text-xs tabular-nums">{formattedAmount}</span>
		</button>
	);
}

function StageColumn({
	defaultCurrency,
	locale,
	onMoveByOffset,
	stage,
}: {
	defaultCurrency: string;
	locale: string;
	onMoveByOffset: (deal: DealCardRow, delta: -1 | 1) => void;
	stage: StageColumnRow;
}) {
	const { isOver, setNodeRef } = useDroppable({ id: stage.id });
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
			<div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overscroll-y-contain p-2.5">
				{stage.deals.map((deal) => (
					<DealCard
						deal={deal}
						formattedAmount={formatMoney(deal.amount, deal.currency, locale)}
						key={deal.id}
						onMoveByOffset={onMoveByOffset}
					/>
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
	const [announcement, setAnnouncement] = useState("");

	// Only show column skeletons if initial sync takes longer than 100 ms.
	useEffect(() => {
		if (pipeline || pipelineResult.type === "complete") {
			setShowSkeleton(false);
			return;
		}
		const timer = window.setTimeout(() => setShowSkeleton(true), SKELETON_DELAY_MS);
		return () => window.clearTimeout(timer);
	}, [pipeline, pipelineResult.type]);

	const stages: readonly StageColumnRow[] = pipeline?.stages ?? [];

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
		(deal: DealCardRow, targetStage: StageColumnRow, preserveFocus: boolean) => {
			if (deal.stageId === targetStage.id) {
				return;
			}
			// Synchronous call: local optimistic update renders in the same frame.
			const write = zero.mutate(
				mutators.deal.moveToStage({
					workspaceId,
					dealId: deal.id,
					stageId: targetStage.id,
				})
			);
			setAnnouncement(`Moved ${deal.name} to ${targetStage.name}`);
			if (preserveFocus) {
				window.requestAnimationFrame(() => {
					const button = document.querySelector<HTMLButtonElement>(`[data-deal-id="${deal.id}"]`);
					button?.focus();
				});
			}
			reportMoveFailure(write.server);
		},
		[workspaceId, zero]
	);

	const handleMoveByOffset = useCallback(
		(deal: DealCardRow, delta: -1 | 1) => {
			const currentIndex = stages.findIndex((s) => s.id === deal.stageId);
			if (currentIndex < 0) {
				return;
			}
			const targetStage = stages[currentIndex + delta];
			if (!targetStage) {
				return;
			}
			moveDeal(deal, targetStage, true);
		},
		[moveDeal, stages]
	);

	const handleDragStart = useCallback((event: DragStartEvent) => {
		setActiveDealId(String(event.active.id));
	}, []);

	const handleDragEnd = useCallback(
		(event: DragEndEvent) => {
			setActiveDealId(null);
			const { active, over } = event;
			if (!over) {
				return;
			}
			const deal = dealsById.get(String(active.id));
			const targetStage = stageById.get(String(over.id));
			if (!(deal && targetStage)) {
				return;
			}
			moveDeal(deal, targetStage, false);
		},
		[dealsById, moveDeal, stageById]
	);

	const handleDragCancel = useCallback(() => {
		setActiveDealId(null);
	}, []);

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
					return `Moved ${deal.name} to ${stage.name}.`;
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

	return (
		<main className="flex h-svh min-w-0 flex-1 flex-col overflow-hidden">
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
					onDragCancel={handleDragCancel}
					onDragEnd={handleDragEnd}
					onDragStart={handleDragStart}
					sensors={sensors}
				>
					<div className="flex min-h-0 flex-1 gap-4 overflow-x-auto overscroll-x-contain p-4">
						{stages.map((stage) => (
							<StageColumn
								defaultCurrency={defaultCurrency}
								key={stage.id}
								locale={locale}
								onMoveByOffset={handleMoveByOffset}
								stage={stage}
							/>
						))}
					</div>
					<DragOverlay>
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
		</main>
	);
}
