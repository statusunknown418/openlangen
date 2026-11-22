import type { Auth, Session } from "@openlangen/auth";
import type { Database } from "@openlangen/db";

export interface Context {
	auth: { api: Pick<Auth["api"], "createApiKey"> };
	db: Database;
	session: Session | null;
}
