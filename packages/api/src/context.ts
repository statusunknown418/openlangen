import type { Session } from "@openlangen/auth";
import type { Database } from "@openlangen/db";

export type Context = {
  session: Session | null;
  db: Database;
};
