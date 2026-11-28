import { createFileRoute } from "@tanstack/react-router";
import type { RequestLogger } from "evlog";
import { useRequest as getNitroRequest } from "nitro/context";
import { ENV } from "../../../env.server";
import { auth, db } from "../../../services";
import { createZeroMutateHandler } from "../../../zero/handlers";

const handleMutate = createZeroMutateHandler({ auth, db, expectedAudience: ENV.BETTER_AUTH_URL });

export const Route = createFileRoute("/api/zero/mutate")({
	server: {
		handlers: {
			POST: ({ request }) => {
				const log = getNitroRequest().context?.log as RequestLogger | undefined;
				return handleMutate(request, log);
			},
		},
	},
});
