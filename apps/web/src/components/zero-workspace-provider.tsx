import { useConnectionState, useZero, ZeroProvider } from "@rocicorp/zero/react";
import { useNavigate } from "@tanstack/react-router";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ENV } from "@/env";
import { mutators } from "@/zero/mutators";
import { queries } from "@/zero/queries";
import { schema } from "@/zero/schema";

const REFRESH_BEFORE_EXPIRY_MS = 60_000;
const MIN_REFRESH_DELAY_MS = 1000;

interface TokenPayload {
	expiresAt: number;
	token: string;
}

interface ZeroWorkspaceProviderProps {
	children: ReactNode;
	initialExpiresAt: number;
	initialToken: string;
	userId: string;
	workspaceId: string;
	workspaceSlug: string;
}

function ZeroSessionSync({
	expiresAt,
	onExpiresAtChange,
	workspaceId,
	workspaceSlug,
}: {
	expiresAt: number;
	onExpiresAtChange: (nextExpiresAt: number) => void;
	workspaceId: string;
	workspaceSlug: string;
}) {
	const zero = useZero();
	const connectionState = useConnectionState();
	const navigate = useNavigate();
	const refreshingRef = useRef<boolean>(false);

	const refreshToken = useCallback(async () => {
		if (refreshingRef.current) {
			return;
		}
		refreshingRef.current = true;
		try {
			const response = await fetch("/api/zero/token", {
				method: "GET",
				credentials: "same-origin",
				cache: "no-store",
			});
			if (response.status === 401) {
				await navigate({ to: "/sign-in" });
				return;
			}
			if (!response.ok) {
				return;
			}
			const next = (await response.json()) as TokenPayload;
			onExpiresAtChange(next.expiresAt);
			await zero.connection.connect({ auth: next.token });
		} catch {
			// Transient network failures retry on the next timer or needs-auth transition.
		} finally {
			refreshingRef.current = false;
		}
	}, [navigate, onExpiresAtChange, zero]);

	// Re-mint 1 minute before expiry so long sessions never drop.
	useEffect(() => {
		const delay = Math.max(MIN_REFRESH_DELAY_MS, expiresAt - Date.now() - REFRESH_BEFORE_EXPIRY_MS);
		const timer = window.setTimeout(() => {
			refreshToken();
		}, delay);
		return () => window.clearTimeout(timer);
	}, [expiresAt, refreshToken]);

	// Re-mint immediately if Zero reports needs-auth.
	useEffect(() => {
		if (connectionState.name === "needs-auth") {
			refreshToken();
		}
	}, [connectionState.name, refreshToken]);

	// Preload workspace, board, and module labels on shell mount so switching to the board needs no fetch.
	useEffect(() => {
		const workspaceHandle = zero.preload(queries.workspaceBySlug({ slug: workspaceSlug }));
		const boardHandle = zero.preload(queries.board({ workspaceId }));
		const labelsHandle = zero.preload(queries.moduleLabels({ workspaceId }));
		return () => {
			workspaceHandle.cleanup();
			boardHandle.cleanup();
			labelsHandle.cleanup();
		};
	}, [workspaceId, workspaceSlug, zero]);

	return null;
}

export function ZeroWorkspaceProvider({
	children,
	initialExpiresAt,
	initialToken,
	userId,
	workspaceId,
	workspaceSlug,
}: ZeroWorkspaceProviderProps) {
	const [expiresAt, setExpiresAt] = useState(initialExpiresAt);

	// Memoized so ZeroProvider keeps a single Zero instance and connection per tab.
	// Subsequent token refreshes update Zero directly via zero.connection.connect({ auth }).
	const context = useMemo(() => ({ userId }), [userId]);

	return (
		<ZeroProvider
			auth={initialToken}
			cacheURL={ENV.ZERO_CACHE_URL}
			context={context}
			mutators={mutators}
			schema={schema}
			userID={userId}
		>
			<ZeroSessionSync
				expiresAt={expiresAt}
				onExpiresAtChange={setExpiresAt}
				workspaceId={workspaceId}
				workspaceSlug={workspaceSlug}
			/>
			{children}
		</ZeroProvider>
	);
}
