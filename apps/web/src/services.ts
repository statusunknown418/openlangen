import { createAuth } from "@openlangen/auth";
import { createDb, createPool } from "@openlangen/db";
import { attachDatabasePool } from "@vercel/functions";
import { ENV } from "./env.server";

const pool = createPool(ENV);
attachDatabasePool(pool);

export const db = createDb(pool);
export const auth = createAuth(ENV, db);
