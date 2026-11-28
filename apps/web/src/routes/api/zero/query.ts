import { createFileRoute } from "@tanstack/react-router";
import type { RequestLogger } from "evlog";
import { useRequest as getNitroRequest } from "nitro/context";
import { ENV } from "../../../env.server";
import { auth } from "../../../services";
import { createZeroQueryHandler } from "../../../zero/handlers";

const handleQuery = createZeroQueryHandler({ auth, expectedAudience: ENV.BETTER_AUTH_URL });

export const Route = createFileRoute("/api/zero/query")({
	server: {
		handlers: {
			POST: ({ request }) => {
				const log = getNitroRequest().context?.log as RequestLogger | undefined;
				return handleQuery(request, log);
			},
		},
	},
});
