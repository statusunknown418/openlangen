## Answers (2026-11-04)

Sources (all fetched 2026-11-04, GET only): Z1 https://zero.rocicorp.dev/docs/connecting-to-postgres · Z2 https://zero.rocicorp.dev/docs/zero-cache-config · Z3 https://zero.rocicorp.dev/docs/self-host · P1 https://planetscale.com/docs/postgres/cluster-configuration/parameters.md · P2 https://planetscale.com/docs/postgres/connecting/pgbouncer.md · P3 https://planetscale.com/docs/postgres/cluster-configuration/single-node.md · P4 https://planetscale.com/docs/postgres/integrations/logical-cdc.md · P5 https://planetscale.com/docs/postgres/connecting/roles.md · P6 https://planetscale.com/docs/postgres/connecting.md · G1 https://www.postgresql.org/docs/18/runtime-config-connection.html · G2 https://www.postgresql.org/docs/18/runtime-config-replication.html · G3 https://www.postgresql.org/docs/18/sql-createeventtrigger.html · G4 https://www.postgresql.org/docs/release/12.0/ · G5 https://www.postgresql.org/docs/18/kernel-resources.html

| # | Claim | Verdict | Key quote (source) |
|---|---|---|---|
| 1 | `default` role, named `postgres` | Confirmed | Z1 + P5 below |
| 2 | max_connections ≥100, default 25 | Confirmed (verbatim) | Z1 |
| 3 | Direct for UPSTREAM, pooled for CVR/CHANGE | Confirmed (also "your API") | Z1 |
| 4 | HA flag + pscale PATCH script | Confirmed | Z1 |
| 5 | Single-node resize = surge/promote; slots lost unless failover | Partly | P3, P4, Z1 |
| 6 | Flag defaults | Confirmed; `ZERO_NUM_SYNC_WORKERS` default is computed | Z2 |
| 7 | Change DB connection count | Not found | Z2 |
| 8 | WAL senders vs max_connections | Do NOT count (since PG12) | G4, G5 |
| 9 | PlanetScale parameters | Partly (names/restart found; numeric defaults mostly not) | P1, P2, P6 |
| 10 | PgBouncer transaction mode / pool per pair | Confirmed; server conns count = [INFERENCE] | P2 |
| 11 | Event triggers / ddlDetection | Superuser-only → not on PS; reset wording Partly; ddlDetection Confirmed present | G3, P5, Z1 |
| 12 | max_slot_wal_keep_size | Zero: dev only, not for prod; PS CDC: "> 4GB" | Z1, P4 |
| 13 | zero-cache machine size | Fly example has none; SST example 1 vCPU/2 GB; 1 GB Not found | Z3 |

1. **Role — Confirmed.** Z1: "`zero-cache` should connect using the `default` role that PlanetScale provides, because PlanetScale user-defined roles cannot create replication slots." P5: "The default `postgres` role is similar to the Postgres `superuser`, but with fewer permissions. It is defined by the following statement: … `NOSUPERUSER CREATEDB CREATEROLE INHERIT LOGIN REPLICATION BYPASSRLS PASSWORD '$PASSWORD';`". Caveat P5: "You should not connect to the database from your application servers using the default role." P4 shows user roles can be created `WITH REPLICATION` ("The `WITH REPLICATION` clause allows the user … to create and use replication slots"), which is in tension with Zero's reason [INFERENCE: Zero's statement likely refers to dashboard-created roles; untested].

2. **Connection limit — Confirmed verbatim.** Z1: "Change `max_connections` to at least 100. The default is 25, which is too low for Zero in most configurations." PlanetScale itself does not publish 25; P6: "PlanetScale sets `max_connections` to a conservative default value that varies depending on cluster size. To find this value, navigate to the "Clusters" page and select the "Parameters" tab."

3. **Pooling — Confirmed (plus API).** Z1: "Make sure to only use a direct connection for the `ZERO_UPSTREAM_DB`, and use pooled URLs for `ZERO_CVR_DB`, `ZERO_CHANGE_DB`, and your API". Z3 Fly example comment: "This *must* be a direct connection (not via pgbouncer)". Note Z1 (Supabase section): "The transaction pooler can break prepared statements and cause errors like `26000 prepared statement ... does not exist`." PS is transaction-only (Q10) but has `max_prepared_statements` "Default: `200`" (P2) [INFERENCE: should mitigate; verify in POC].

4. **HA — Confirmed.** Z1: "run `zero-cache` with `ZERO_UPSTREAM_PG_REPLICATION_SLOT_FAILOVER=true` so it creates failover-enabled slots." Z2: "`ZERO_UPSTREAM_PG_REPLICATION_SLOT_FAILOVER` default: `false`" and "Has no effect on Postgres versions before 17." Script (Z1, exact):
```bash
APP=""        # your ZERO_APP_ID — on Zero Cloud this is your instance ID
ORG=""        # PlanetScale organization
DB=""         # PlanetScale database
BRANCH="main"
SHARD="0"

if [ -z "$APP" ] || [ -z "$ORG" ] || [ -z "$DB" ]; then
  echo "Set APP, ORG, and DB first — nothing was sent."
elif pscale api -X PATCH "organizations/${ORG}/databases/${DB}/branches/${BRANCH}/changes" --input=- >/dev/null <<EOF
{
  "parameters": {
    "patroni": {
      "slots": [
        "${APP}_${SHARD}_a", "${APP}_${SHARD}_b", "${APP}_${SHARD}_c", "${APP}_${SHARD}_d",
        "${APP}_${SHARD}_e", "${APP}_${SHARD}_f", "${APP}_${SHARD}_g", "${APP}_${SHARD}_h",
        "${APP}_${SHARD}_i", "${APP}_${SHARD}_j", "${APP}_${SHARD}_k", "${APP}_${SHARD}_l",
        "${APP}_${SHARD}_m", "${APP}_${SHARD}_n", "${APP}_${SHARD}_o", "${APP}_${SHARD}_p",
        "${APP}_${SHARD}_q", "${APP}_${SHARD}_r", "${APP}_${SHARD}_s", "${APP}_${SHARD}_t",
        "${APP}_${SHARD}_u", "${APP}_${SHARD}_v", "${APP}_${SHARD}_w", "${APP}_${SHARD}_x",
        "${APP}_${SHARD}_y", "${APP}_${SHARD}_z"
      ]
    },
    "pgconf": {
      "sync_replication_slots": "on",
      "hot_standby_feedback": "on"
    }
  }
}
EOF
then
  echo "Success. Confirm with:"
  echo "  pscale api organizations/${ORG}/databases/${DB}/branches/${BRANCH}/parameters | grep -o '${APP}_${SHARD}_[a-z]'"
else
  echo "Failed — see the error above."
fi
```
Our branch must be substituted for `BRANCH="main"` if different.

5. **Resize — Partly.** P3: "During the resize, we will surge a new replica on the selected size, sync your data, promote the replica to primary, and decommission the old node." P3 does not call it a "failover" nor mention slots. Z1: "By default a logical replication slot does **not** survive promotion of a standby, so after a failover zero-cache would find its slot missing and re-sync every replica from scratch." P4: "configure the following to ensure that your CDC stream is maintained during any switchover or failover. Without these settings, manual intervention will be required"; "If your CDC client sleeps for long periods, a failover can proceed before slots are synced, which risks losing the logical slot." [INFERENCE] the surge-replica promotion is a switchover, so the failover-slot setup (Q4) should apply on single node too; unverified whether Patroni slot sync runs on a single-node surge. Zero recovers by full resync (not data loss).

6. **Flags — Confirmed (Z2).**
   - `ZERO_UPSTREAM_MAX_CONNS`: "The maximum number of connections to open to the upstream database for committing mutations. This is divided evenly amongst sync workers. In addition to this number, zero-cache uses one connection for the replication stream. Note that this number must allow for at least one connection per sync worker, or zero-cache will fail to start." default: `20`.
   - `ZERO_CVR_MAX_CONNS`: "The maximum number of connections to open to the CVR database. This is divided evenly amongst sync workers." (same ≥1/worker note) default: `30`.
   - `ZERO_CHANGE_MAX_CONNS`: "is deprecated and no longer controls change database connection usage. Size the database or pooler as described under [Change DB](#change-db)."
   - `ZERO_INITIAL_SYNC_TABLE_COPY_WORKERS`: "Each worker uses a database connection, copies a single table at a time, and buffers up to (approximately) 10 MB of table data in memory during initial sync." default: `5`.
   - `ZERO_NUM_SYNC_WORKERS`: no literal default; "Leave this unset to use `max(1, availableParallelism() - 1)`, reserving one core for the replicator."
   - **`ZERO_ENABLE_CRUD_MUTATIONS` exists**: "Enables support for legacy CRUD mutations. When this is `false`, view-syncers do not connect to the upstream database for CRUD writes, and push messages with CRUD mutations return an error response." default: `true`. Z3 Fly example sets `ZERO_ENABLE_CRUD_MUTATIONS = "false"`. `enableLegacyMutators`: Not found in Z2, Z3, /docs/schema.md, /docs/mutators.md.
   - Upstream pool with custom mutators only: per the quote above, with the flag `false` view-syncers do not connect upstream for CRUD; with default `true` the pool is configured [INFERENCE: opened lazily or not is unverified]. Replication stream still uses 1 upstream connection.

7. **Change DB — Not found.** The Change DB section (Z2) only says: "The Postgres database used to store recent replication log entries … If unspecified, the upstream-db will be used." No connection count is given, despite the deprecation note pointing there. Z1 adds stall detection ("default no-progress timeout is 30 seconds"). Tried Z1, Z2, Z3.

8. **PG18 — WAL senders do not count.** G4 (PG12 release): "Make max_wal_senders not count as part of max_connections". G5: "one semaphore per allowed connection (max_connections), … allowed WAL sender process (max_wal_senders)" (separate slots). G1 `max_connections`: "The default is typically 100 connections … This parameter can only be set at server start. PostgreSQL sizes certain resources based directly on the value of max_connections. Increasing its value leads to higher allocation of those resources, including shared memory." `superuser_reserved_connections`: "Whenever the number of active concurrent connections is at least max_connections minus superuser_reserved_connections, new connections will be accepted only for superusers. … The default value is three connections." `reserved_connections`: "reserved for connections by roles with privileges of the pg_use_reserved_connections role … The default value is zero connections." G2 `max_wal_senders`: "Specifies the maximum number of concurrent connections from standby servers or streaming base backup clients (i.e., the maximum number of simultaneously running WAL sender processes). The default is 10." Note: Zero's *initial-sync copy* connections are normal backends and do count [INFERENCE].

9. **PlanetScale parameters — Partly.** Addressing (P1): "`pgconf.max_connections` for PostgreSQL settings or `pgbouncer.default_pool_size` for PgBouncer settings". P1 table ("Restart Required"): `max_connections` ✅ "Sets the maximum number of concurrent connections"; `default_pool_size` (no restart) "Sets the number of server connections to allow per user/database pair"; `max_slot_wal_keep_size` (no restart); `sync_replication_slots` (no restart) "Required for logical replication failover"; `hot_standby_feedback` (no restart) "Required for logical replication failover"; also `max_wal_senders` ✅, `max_replication_slots` ✅. Defaults: `default_pool_size` "Default: `20`" (P2); PG defaults `max_slot_wal_keep_size` "-1 (the default)", `sync_replication_slots` "disabled by default", `hot_standby_feedback` "The default value is off" (G2) — PlanetScale-specific values Unverified. Restart on PS: "PlanetScale performs a rolling restart … brief several-second window … All direct database connections will be terminated" (P1) [INFERENCE: on single node = full outage of seconds]. Per-size `max_connections` limit / whether 70 is allowed on PS-5: Not found (P1, P6, https://planetscale.com/docs/llms.txt searched); only P6 "varies depending on cluster size". Memory per connection: only qualitative, P6: "Each connection made to a Postgres server spawns a new process, which consumes system resources including memory and CPU."

10. **PgBouncer — Confirmed.** P2: "PgBouncer supports three pooling modes, but PlanetScale-managed PgBouncers operate in transaction pooling mode only." Pool size: "How many server connections to allow per user/database pair. Default: `20`" → each pair has its own pool. `max_client_conn` "per PgBouncer. Default: `100`"; `max_user_connections`/`max_db_connections` "Default: `0`" (unlimited). Count toward `max_connections`: no explicit sentence; P2 "total server connections to Postgres are likewise the sum of each PgBouncer's `default_pool_size`" and session pooling "Postgres connection counts do not decrease, connection limits are reached at the same rate" [INFERENCE: yes, server connections are normal backends].

11. **Event triggers.** G3: "Only superusers can create event triggers." P5 role is `NOSUPERUSER` → [INFERENCE] `CREATE EVENT TRIGGER` fails for `postgres`; Z1's PlanetScale section is silent on this. Z1 without triggers: "any schema change triggers a full reset of all server-side and client-side state. For small databases (< 10GB) this can be OK, but for bigger databases you should either manually tell Zero about the schema change". Our belief is Partly right: the hook needs BOTH steps. Z1: "first opt into manual DDL detection by setting `ddlDetection` to `true` … `UPDATE zero_0."shardConfig" SET "ddlDetection" = true;`" then "`SELECT zero_0.update_schemas();`" — "call `update_schemas()` after the DDL statements but before any dependent data changes", ideally in one transaction. Schema `zero_0` assumes app id `zero`, shard `0`.

12. **`max_slot_wal_keep_size`.** Z1: "For development databases, you can set a `max_slot_wal_keep_size` value … This configuration can cause problems like `slot has been invalidated because it exceeded the maximum reserved size` and is not recommended for production databases." P4: "A reasonable starting point is > 4GB, and monitor your replication lag, your database's change rate … and available disk space."

13. **Machine size — Partly.** Z3 Fly `fly.toml` (image `rocicorp/zero:1.11.3`) has no `[[vm]]`/memory setting. Only sizes in Z3 are SST/other examples: `cpu: '1 vCPU', memory: '2 GB'` (single node) and `cpu: '2 vCPU', memory: '4 GB'` (multi-node). 1 GB: Not found as enough or insufficient. Z2 initial sync buffers "~10 MB" per copy worker.

## 14. Connection budget at `max_connections = 70` [INFERENCE throughout]

| Item | Conns | Basis |
|---|---|---|
| PS internal (2 Patroni + 1 exporter, observed) | 3 | given |
| `superuser_reserved_connections` | 3 | G1 default; PS value Unverified. `postgres` is NOSUPERUSER, cannot use them |
| `reserved_connections` | 0 | G1 default |
| PgBouncer pools: app, jobs, postgres(zero CVR+change) × `pgbouncer.default_pool_size=10` | 30 | P2 per user/db pair; lowered from 20 so 3×20=60 can't starve direct conns |
| zero replication stream (walsender) | 0 | G4: not in max_connections (uses max_wal_senders) |
| zero initial sync `ZERO_INITIAL_SYNC_TABLE_COPY_WORKERS=2` | 2 | Z2 "Each worker uses a database connection"; startup/resync only |
| zero upstream pool `ZERO_UPSTREAM_MAX_CONNS=1` with `ZERO_ENABLE_CRUD_MUTATIONS=false` | 1 | Z2 ≥1 per sync worker; flag false → no CRUD connects |
| migration (direct) | 1 | given |
| **Subtotal** | **40** | |
| Headroom (PS ops, psql, slot snapshot during sync, failover overlap) | 30 | 70 − 40 |

Recommended zero-cache flags (Z2): `ZERO_NUM_SYNC_WORKERS=1` (unset on 1 vCPU already yields `max(1, 0)=1`); `ZERO_UPSTREAM_MAX_CONNS=1`; `ZERO_ENABLE_CRUD_MUTATIONS=false`; `ZERO_CVR_MAX_CONNS=10` (client conns to PgBouncer; ≤ pool so no queueing; ≥1 per worker); `ZERO_INITIAL_SYNC_TABLE_COPY_WORKERS=2` (default 5 also fits: total 43); `ZERO_UPSTREAM_PG_REPLICATION_SLOT_FAILOVER=true`. Leave `ZERO_CHANGE_MAX_CONNS` unset (deprecated). Change-DB usage undocumented (Q7) but bounded by the shared `postgres` pool of 10. Using the `postgres` role for zero conflicts with P5's "should not connect … from your application servers using the default role"; accept for POC.
