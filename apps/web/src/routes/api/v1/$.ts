import { createPublicApiHandler } from "@openlangen/api/public";
import { createFileRoute } from "@tanstack/react-router";
import type { RequestLogger } from "evlog";
import { useRequest as getNitroRequest } from "nitro/context";
import { auth, db } from "../../../services";

const publicApi = createPublicApiHandler({ auth, db });

function handle({ request }: { request: Request }) {
	const log = getNitroRequest().context?.log as RequestLogger | undefined;
	return publicApi(request, log);
}

export const Route = createFileRoute("/api/v1/$")({
	server: { handlers: { GET: handle, POST: handle } },
});
