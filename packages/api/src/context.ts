import type { Session } from "@openlangen/auth";
import type { Database } from "@openlangen/db";

export interface Context {
	db: Database;
	session: Session | null;
}
