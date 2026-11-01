import { createAuth } from "@openlangen/auth";
import { createDb } from "@openlangen/db";

import { ENV } from "./env.server";

export const db = createDb(ENV);
export const auth = createAuth(ENV, db);
