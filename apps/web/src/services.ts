import { createAuth } from "@openlangen/auth";
import { assertModelPriced, VERCEL_GATEWAY_PROVIDER } from "@openlangen/core";
import { createDb, createPool } from "@openlangen/db";
import { attachDatabasePool } from "@vercel/functions";
import { ENV } from "./env.server";

// Refuse to boot if the configured Kyla model has no entry in the price table.
assertModelPriced(VERCEL_GATEWAY_PROVIDER, ENV.KYLA_MODEL);

const pool = createPool(ENV);
attachDatabasePool(pool);

export const db = createDb(pool);
export const auth = createAuth(ENV, db);
/** Polar loads only when POLAR_ACCESS_TOKEN is set; see createAuthOptions. */
export const billingEnabled = Boolean(ENV.POLAR_ACCESS_TOKEN);
