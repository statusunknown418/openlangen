import { createFileRoute } from "@tanstack/react-router";
import type { RequestLogger } from "evlog";
import { useRequest as getNitroRequest } from "nitro/context";
import { auth } from "../../../services";
import { createZeroTokenHandler } from "../../../zero/handlers";

const handleToken = createZeroTokenHandler({ auth });

export const Route = createFileRoute("/api/zero/token")({
	server: {
		handlers: {
			GET: ({ request }) => {
				const log = getNitroRequest().context?.log as RequestLogger | undefined;
				return handleToken(request, log);
			},
		},
	},
});
