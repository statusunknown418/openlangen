import type { ApiKey } from "@better-auth/api-key/types";
import { queryOptions } from "@tanstack/react-query";
import { createIsomorphicFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { isAPIError } from "better-auth/api";

import { authClient } from "@/lib/auth-client";
import { auth } from "@/services";

const FORBIDDEN = 403;

function listQuery(workspaceId: string) {
	return { configId: "workspace", organizationId: workspaceId, sortBy: "createdAt", sortDirection: "desc" } as const;
}

export interface ApiKeySummary {
	createdAt: string;
	enabled: boolean;
	id: string;
	lastUsed: string | null;
	name: string;
	start: string | null;
}

// Only display fields cross the SSR boundary or enter the query cache.
function summary({
	createdAt,
	enabled,
	id,
	lastRequest,
	name,
	start,
}: Pick<ApiKey, "createdAt" | "enabled" | "id" | "lastRequest" | "name" | "start">): ApiKeySummary {
	return {
		createdAt: new Date(createdAt).toISOString(),
		enabled,
		id,
		lastUsed: lastRequest ? new Date(lastRequest).toISOString() : null,
		name: name ?? "Unnamed key",
		start,
	};
}

const listKeys = createIsomorphicFn()
	.server(async (workspaceId: string) => {
		try {
			const data = await auth.api.listApiKeys({ headers: getRequestHeaders(), query: listQuery(workspaceId) });
			return data.apiKeys.map(summary);
		} catch (error) {
			if (isAPIError(error) && error.statusCode === FORBIDDEN) {
				return null;
			}
			throw error;
		}
	})
	.client(async (workspaceId: string) => {
		const { data, error } = await authClient.apiKey.list({ query: listQuery(workspaceId) });
		if (error?.status === FORBIDDEN) {
			return null;
		}
		if (error) {
			throw new Error(error.message ?? "Could not load API keys.");
		}
		return data.apiKeys.map(summary);
	});

export function workspaceKeysQuery(workspaceId: string, userId: string) {
	return queryOptions({
		queryKey: ["api-keys", workspaceId, userId] as const,
		queryFn: () => listKeys(workspaceId),
		retry: false,
		staleTime: Number.POSITIVE_INFINITY,
	});
}
