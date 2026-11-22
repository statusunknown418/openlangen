import { handleRpc } from "@openlangen/api/rpc";
import { createFileRoute } from "@tanstack/react-router";

import { createContext } from "../../../context";

async function handle({ request }: { request: Request }) {
	return await handleRpc(request, await createContext({ req: request }));
}

export const Route = createFileRoute("/api/rpc/$")({
	server: {
		handlers: {
			HEAD: handle,
			GET: handle,
			POST: handle,
			PUT: handle,
			PATCH: handle,
			DELETE: handle,
		},
	},
});
