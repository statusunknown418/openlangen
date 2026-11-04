## Answers (2026-11-04)

Repo state, read 2026-11-04:
- `packages/db/src/index.ts` exports `createPool(env)`, which builds a node-postgres `Pool` from `env.DATABASE_URL` with `max: 5`, `idleTimeoutMillis: 5000`, `connectionTimeoutMillis: 5000`, `maxLifetimeSeconds: 3600` and an `error` handler. It also exports `createDb(pool)`, which is `drizzle({ relations, client: pool })`. Nothing reads env at import time. The env object is passed in by `apps/web/src/services.ts`.
- `DatabaseConfig` requires both `DATABASE_URL` and `DATABASE_DIRECT`.
- `relations.ts` pulls in the Better Auth schema. That is table metadata only, no data.
- `drizzle.config.ts` migrates over `DATABASE_DIRECT` with `schemaFilter: ["public"]`. Today the only tables are Better Auth's, all in `public`.
- `packages/auth` needs `BETTER_AUTH_SECRET` and `POLAR_ACCESS_TOKEN`. `packages/api` depends on `auth`.
- The installs are isolated: root `node_modules/@openlangen` contains only `config`. A package therefore can't import an undeclared workspace dependency.
- `packages/db/src/env.ts` is stale codegen. It lists `DATABASE_PASSWORD` and `DATABASE_DEFAULT_ROLE`, which are not in `.env.schema`.

### 1. Trigger.dev and databases
- **Create the client once:** "Create the client at module scope and import it wherever you query. The worker loads the module once per process, so every run on that worker reuses the same pool." Also: "Don't create a client inside `run()` or a lifecycle hook, which opens a new pool on every run" ([database-connections](https://trigger.dev/docs/database-connections)).
- **Pool size:** "one connection per run (`max: 1`) is enough for node-postgres, Prisma, and Drizzle; raise it only when a single run issues queries in parallel." The defaults are "node-postgres (`pg`) | 10", "Drizzle (node-postgres) | 10 (the underlying `pg` pool)" and "Prisma (v7, `pg` adapter) | 10". The page sizes usage as "concurrent executing runs × pool size per run": "Queued, waiting, and suspended runs use none." (same page)
- **Pooling:** "Use the pooled endpoint for your tasks. Use the direct endpoint for schema migrations (Prisma Migrate, Drizzle Kit)". For PgBouncer in transaction mode: "With node-postgres, don't rely on prepared statements." (same page)
- **Waits:** "A `pg` Pool (node-postgres and Drizzle) … can't be reused after a full close, so give them a short idle timeout instead" (`idleTimeoutMillis: 10_000`). "Prisma reconnects lazily, so disconnect it from a global `tasks.onWait` handler". Also: "Don't hold a client across a slow await … Query, release, then do the slow work." (same page)
- **Error handler:** "an unhandled `error` event crashes the worker" (same page).
- **Drizzle guide:** module-level `const db = drizzle(process.env.DATABASE_URL!)`, plus "add `pg` to the `externals` array … installed and loaded from `node_modules` at runtime" ([drizzle](https://trigger.dev/docs/guides/frameworks/drizzle)).
- **Prisma:** module-level `new PrismaClient`. `prismaExtension` takes `directUrlEnvVarName` and `migrate: true` ([prisma](https://trigger.dev/docs/guides/frameworks/prisma), [prismaExtension](https://trigger.dev/docs/config/extensions/prismaExtension)).
- **Warm starts:** `processKeepAlive` will "Keep the process alive after the task has finished running … the process could be killed at any time". Its default is `maxExecutionsPerProcess: 50` ([config](https://trigger.dev/docs/config/config-file#process-keep-alive)).
- **v4 `locals`, middleware and hooks:** the docs show `locals.create` with `tasks.middleware("db", …)` calling connect/disconnect, and `tasks.onWait("db", …)` / `tasks.onResume("db", …)` calling `db.disconnect()` / `db.connect()`. They also say "`init.ts` … is useful for registering global lifecycle hooks, initializing a database connection" ([tasks overview](https://trigger.dev/docs/tasks/overview#middleware-and-locals-functions)).
- [INFERENCE] The newer database-connections page supersedes that pattern for `pg`. Use a module pool with an idle timeout, not middleware.
- **Verdict:** the repo's pool settings are right except `max: 5`. Jobs should use `max: 1`.

### 2. Monorepo
- **Bundling:** "All code is bundled by default, but you can exclude some packages from the bundle using the `external` option". An excluded package goes into "a dynamically generated package.json … same as the version found in your `node_modules`". The entries are package names, so `ai` covers `ai/rsc`. `autoDetectExternal` defaults to `true` ([config](https://trigger.dev/docs/config/config-file#external)).
- [INFERENCE] Workspace packages that export `./src/*.ts`, like `@openlangen/db`, get bundled as source.
- **Monorepo setup:** "Tasks as a package" or "Tasks in apps" ([manual setup](https://trigger.dev/docs/manual-setup#monorepo-setup)). The official examples are [turborepo-prisma-tasks-package](https://github.com/triggerdotdev/examples/tree/main/monorepos/turborepo-prisma-tasks-package) (pnpm, `@repo/tasks` depends on `"@repo/db": "workspace:*"`, `runtime: "node"`) and [turborepo-prisma-tasks-trigger](https://github.com/triggerdotdev/examples/tree/main/monorepos/turborepo-prisma-tasks-trigger) ([guide](https://trigger.dev/docs/guides/example-projects/turborepo-monorepo-prisma)).
- **Bun:** "The trigger.dev CLI does not yet support Bun. So you will need to run the CLI using Node.js" ([bun](https://trigger.dev/docs/guides/frameworks/bun)). `runtime` "If you don't set a `runtime`, your tasks run on the current Node.js LTS" ([config](https://trigger.dev/docs/config/config-file#runtime)). Two issues are open:
  - [#3272](https://github.com/triggerdotdev/trigger.dev/issues/3272): a Bun runtime deploy with `"workspaces"` fails with "Workspace not found", while `node-22` works.
  - [#3905](https://github.com/triggerdotdev/trigger.dev/issues/3905): "CLI crashes with 'Invalid comparator: catalog:'" when the `@trigger.dev/*` dependencies use `catalog:`.
  - So: keep runtime `node` and pin the `@trigger.dev/*` versions exactly.
- **Env at build time vs run time:** dashboard vars arrive through `process.env` at run time. `syncEnvVars` "resolve[s] secrets at deploy time", and the extension's own credentials "need to be supplied to the `deploy` CLI command" ([env vars](https://trigger.dev/docs/deploy-environment-variables)). Deploy also indexes the code: "we load and execute your task files to discover exports" ([troubleshooting](https://trigger.dev/docs/troubleshooting)). So module scope must not throw when a var is missing. `new Pool()` doesn't connect, so it is safe there.

**Can `apps/jobs` import `@openlangen/db` today?** Yes. It is already a factory, not an import-time singleton. Four changes are needed:
- (a) Change `createPool` to take `{ url, max }`. That lets jobs pass `max: 1` and stops it requiring `DATABASE_DIRECT`, which jobs must never hold.
- (b) Give the jobs role its own env var, `JOBS_DATABASE_URL`, on port 6432 as user `jobs.<branch_id>`. Never sync Vercel env into Trigger.dev.
- (c) Make `@openlangen/db` the only `@openlangen/*` dependency of `apps/jobs`. Isolated installs then make `@openlangen/auth`/`api` and the Polar token unimportable.
- (d) Add `build.external: ["pg"]` and leave varlock's `@openlangen/db/env` unimported.

### 3. Secrets
- **Storage and display:** a Secret variable's value is "hidden in the dashboard and cannot be viewed after creation" ([env vars](https://trigger.dev/docs/deploy-environment-variables#secret-environment-variables)). In the source, values are "stored in the Postgres Database, encrypted using aes-256-gcm with ENCRYPTION_KEY, or with an AWS KMS key when `awsKmsKeyId` is set" ([secretStore.server.ts](https://github.com/triggerdotdev/trigger.dev/blob/main/apps/webapp/app/services/secrets/secretStore.server.ts)). The docs also say: "Never pass secrets in the task payload, as payloads are logged and visible in the dashboard."
- **Incident (Nov 1 2026):** "The attacker gained unauthorized access to environment variables for these organizations … We have emailed all impacted account owners with steps to mitigate" ([blog](https://trigger.dev/blog/security-incident-nov-2026)). The status page shows it Resolved at 22:50 UTC, affecting "API", and says "We will follow up with more details" ([status](https://status.trigger.dev/incident/1110434?mp=true)).
  - Unverified: what the emailed mitigation steps were. Neither URL lists them.
  - [INFERENCE] Treat every value ever stored in Trigger.dev env as burned and rotate it.
- **API keys:** "On the Free and Hobby plans only the **No restrictions** preset is available" ([apikeys](https://trigger.dev/docs/apikeys)). [INFERENCE] The `TRIGGER_SECRET_KEY` on Vercel can therefore deploy code.
- **Static IPs:** "Paid plans only: Available for paid customers (free customers use dynamic IPs)" ([changelog](https://trigger.dev/changelog/static-ips)). "Static IP addresses are also available on the Regions page for paid plans" ([triggering](https://trigger.dev/docs/triggering#region)). Paid plans are Hobby "$10/month" and Pro "$50/month" ([pricing](https://trigger.dev/pricing)).
  - Unverified: any separate static-IP price. The pricing page doesn't mention static IPs.
  - The source stores `staticIPs` on the region (`workerInstanceGroup`), not on the org ([RegionsPresenter](https://github.com/triggerdotdev/trigger.dev/blob/main/apps/webapp/app/presenters/v3/RegionsPresenter.server.ts)). [INFERENCE] Every paying customer in that region shares the IPs.
- **Private networking:** "Private networking is a Pro and Enterprise feature" ([private networking](https://trigger.dev/docs/private-networking/overview)). The pricing data has `"privateLinkConnectionLimit":4`.
- **Workload identity:** "Workload identity is in private beta on Trigger.dev Cloud". It lets a task "access AWS and other services without storing long-lived credentials", and needs SDK/CLI "4.8.3 or later" ([oidc](https://trigger.dev/docs/oidc)).

### 4. PlanetScale Postgres
- **IP restrictions:** "Rules apply to all roles and schemas unless specified otherwise." "**Role** (optional): Leave empty to apply to all PostgreSQL roles, or specify a particular role". Rules don't touch open connections: "It does not impact or disconnect existing connections" ([ip-restrictions](https://planetscale.com/docs/postgres/connecting/ip-restrictions)). So restrictions work per role and per schema, at database level.
- **Limited roles:** the dashboard, CLI and API build roles from built-in roles. `pg_read_all_data` is described as "Read data from all tables" ([roles](https://planetscale.com/docs/postgres/connecting/roles)), and in Postgres it acts "as if having SELECT rights on those objects" ([predefined roles](https://www.postgresql.org/docs/current/predefined-roles.html)). A dashboard role can't exclude Better Auth.
  - Use SQL instead: "Use this path when you need fine-grained permissions that the managed role builder doesn't expose (for example, table- or column-level `GRANT`s)". Such roles "will not display on your database settings", and "when you connect, you must append the branch id to the user" (roles).
- **CONNECTION LIMIT:** "If role can log in, this specifies how many concurrent connections the role can make. -1 (the default) means no limit." It "is only enforced approximately" ([CREATE ROLE](https://www.postgresql.org/docs/current/sql-createrole.html)).
  - PlanetScale documents only role-level `ALTER ROLE app_user SET …` ([parameters](https://planetscale.com/docs/postgres/cluster-configuration/parameters)).
  - Unverified: `ALTER ROLE … CONNECTION LIMIT` on PlanetScale. I tried the roles, parameters, compatibility and pgbouncer pages.
  - PgBouncer-side caps: "`max_user_connections` | Do not allow more than this many server connections per user" and "`max_user_client_connections`" ([pgbouncer](https://planetscale.com/docs/postgres/connecting/pgbouncer)).
- **Roles through PgBouncer:** you connect with "the same credentials as a direct connection, but use port `6432`" (pgbouncer page). The PgBouncer blog runs "3 distinct Postgres users we use for clients connecting through PgBouncer" ([blog](https://planetscale.com/blog/scaling-postgres-connections-with-pgbouncer)). Traffic Control "can also target custom roles created by `CREATE ROLE`" ([blog](https://planetscale.com/blog/patterns-for-postgres-traffic-control)).
  - Unverified: an explicit statement that SQL-created roles authenticate through the local PgBouncer. Test it with `psql "… port=6432 user=jobs.<branch_id>"`.

### 5. Least-privilege GRANTs
PostgreSQL docs used here:
- "No privileges are granted to PUBLIC by default on tables, table columns, sequences" ([privileges](https://www.postgresql.org/docs/current/ddl-priv.html)).
- "Granting permission on a table does not automatically extend permissions to any sequences". "A user may perform SELECT, INSERT, etc. on a column if they hold that privilege for either the specific column or its whole table. Granting the privilege at the table level and then revoking it for one column will not do what one might wish" ([GRANT](https://www.postgresql.org/docs/current/sql-grant.html)).
- `ALTER DEFAULT PRIVILEGES` "does not affect privileges assigned to already-existing objects". New objects are "only affected by the default privileges of the current role" ([ADP](https://www.postgresql.org/docs/current/sql-alterdefaultprivileges.html)). So `FOR ROLE` must name the migrator.

[INFERENCE] Layout: Better Auth stays in `public` with no jobs grants. App tables go in `app`, mailbox credentials in `secrets`. Set `drizzle.config.ts` `schemaFilter` to `["public","app","secrets"]`. Run this as the migrator over `DATABASE_DIRECT`:
```sql
CREATE ROLE jobs LOGIN PASSWORD '…' CONNECTION LIMIT 10;
ALTER ROLE jobs SET statement_timeout = '60s';
ALTER ROLE jobs SET idle_in_transaction_session_timeout = '30s';
CREATE SCHEMA app; CREATE SCHEMA secrets; REVOKE ALL ON SCHEMA secrets FROM PUBLIC;
GRANT USAGE ON SCHEMA app TO jobs;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA app TO jobs;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA app TO jobs;
ALTER DEFAULT PRIVILEGES FOR ROLE <migrator> IN SCHEMA app GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO jobs;
ALTER DEFAULT PRIVILEGES FOR ROLE <migrator> IN SCHEMA app GRANT USAGE, SELECT ON SEQUENCES TO jobs;
GRANT SELECT (id, name, slug) ON public.organization TO jobs;  -- optional, column-level only
-- nothing on public.user/session/account/verification or secrets.*
```
- **Tokens in a shared table:** grant column lists that leave out the token column. Never grant table-level and then revoke a column.
- **Check:** run `SET ROLE jobs; SELECT 1 FROM public.session;`. It must fail with permission denied.

### 6. Mailbox tokens
- **Google:** "Store tokens securely at rest and never transmit them in plain text." "For server-side applications that store tokens for many users, encrypt them at rest and ensure that your datastore is not publicly accessible to the Internet" ([best practices](https://developers.google.com/identity/protocols/oauth2/resources/best-practices)).
- **Microsoft:** "Refresh tokens need to be stored safely like access tokens or application credentials" and "Securely delete the old refresh token after acquiring a new one" ([refresh tokens](https://learn.microsoft.com/en-us/entra/identity-platform/refresh-tokens)). "Don't store credentials in code or config … use managed identities for Azure resources or Azure Key Vault" ([checklist](https://learn.microsoft.com/en-us/entra/identity-platform/identity-platform-integration-checklist)).
- **Envelope encryption:** "The DEK is encrypted (also known as wrapped) by a key encryption key (KEK) … envelope encryption". "Generate DEKs locally". "Store KEKs centrally" ([Cloud KMS](https://cloud.google.com/kms/docs/envelope-encryption)).
- **AWS KMS cost:** "$1/month" per key, "free tier of 20,000 requests/month" ([pricing](https://aws.amazon.com/kms/pricing/)). Requests cost $0.000003 each, i.e. $0.03 per 10k ([price JSON](https://b0.p.awsstatic.com/pricing/2.0/meteredUnitMaps/kms/USD/current/kms.json)).
- **Better Auth:** `encryptOAuthTokens` has "@default false" (`@better-auth/core` 1.7.12 `init-options.d.mts`). Mailbox tokens belong in `secrets`, not in `account`.

[INFERENCE] Assume a full leak of Trigger.dev env. Minting tokens needs the refresh token plus the OAuth client secret. Reading the auth tables needs a role that has grants on them.

| Option | What a full Trigger.dev env leak yields | Cost | Complexity |
|---|---|---|---|
| (a) Tasks POST `{messageId}` to a Vercel internal route. KEK and Google/Microsoft client secrets exist only on Vercel. | No tokens, no auth tables. The route sends only rows the jobs role can't write, and re-checks caps, suppression, window and idempotency. A leaked caller secret can at most send approved mail early, within the 30/day cap. Authenticating the caller with a Trigger.dev OIDC token removes even that. | About $0. One function call per send. | Low: one route, AES-GCM through `node:crypto`. |
| (b) KEK in Trigger.dev, database IP-allowlisted to Trigger.dev static IPs | Everything. The IPs are shared per region, so an attacker on a $10 Hobby plan connects from an allowed IP, reads the ciphertext and decrypts it with the leaked KEK. | $10/mo+ | Low, but **fails the goal**. |
| (c) AWS KMS through Trigger.dev workload identity, IAM trust pinned to `org:…:project:…:env:PROD` | No AWS credentials are in env, so ciphertext is useless. | About $1–2/mo | Higher: an AWS account, an IAM OIDC provider, the private beta, SDK ≥ 4.8.3. |

**Pick (a).** Move to (c) only if sending ever leaves Vercel. (b) is defense-in-depth for app data at best.

### 7. Connection math
- **Usage:** jobs client connections = executing runs × N.
- **Burst:** the environment can burst to 2× its base, but "any single limit can allow at most" the base ([concurrency](https://trigger.dev/docs/concurrency)). Free is 20/40 and Hobby 50/100 (pricing).
- **PgBouncer:** `max_client_conn` is "per PgBouncer. Default: `100`" and is shared with Vercel.

| Plan | Runs (base/burst) | N=5 (today) | N=1 | N=1 + named limit `db` total 20 |
|---|---|---|---|---|
| Free | 20 / 40 | 100 / **200** | 20 / 40 | ≤ 20 |
| Hobby | 50 / 100 | **250 / 500** | 50 / **100** | ≤ 20 |

On the server side, `default_pool_size` 10 per (user, db) pair caps jobs at 10 Postgres connections. Web gets another 10, which leaves room under `max_connections` 70. Excess clients queue at PgBouncer instead of failing.

What can actually run out is `max_client_conn`: N=5 exhausts it on either plan, and N=1 on a Hobby burst.

Recommendation:
- `max: 1` with `idleTimeoutMillis` ≤ 10s.
- Every DB-touching task holds `concurrencyLimit({ name: "db", total: 20 })`.
- Raise `max_client_conn` to about 500. The PgBouncer blog says it is "frequently set in the 1000s".
- Set `CONNECTION LIMIT 10` on `jobs` as the backstop.
- Never hold a pool client across Gmail or Graph calls.

### Recommended layout
- **Roles:**
  - migrator: the PlanetScale default role, used only over `DATABASE_DIRECT` in CI.
  - `web`: a dashboard role with read/write on all data, so it can see auth tables and `secrets`.
  - `jobs`: created in SQL as in §5, with no auth tables and no `secrets`.
- **URLs:** Vercel gets `DATABASE_URL` (web, :6432). Trigger.dev gets only `JOBS_DATABASE_URL` (jobs, :6432). `DATABASE_DIRECT` lives only in CI and on the migration machine.
- **Trigger.dev env:** `JOBS_DATABASE_URL`, `OPENLANGEN_INTERNAL_URL`, the internal caller secret (or OIDC), and LLM keys. No Polar token, `BETTER_AUTH_SECRET`, KEK or OAuth client secrets.
- **Token decryption:** only on Vercel, inside the internal send route. Tokens are stored in `secrets.mailbox_credential` with AES-256-GCM and a key-version prefix.
- **Pools:** Vercel stays at `max: 5`. Jobs uses `max: 1` with the shared limit `db` total 20. PgBouncer `default_pool_size` 10 and `max_client_conn` about 500. `jobs` gets `CONNECTION LIMIT 10`.
- **`apps/jobs`:**
  - Its only workspace dependency is `@openlangen/db`, using `createPool({ url, max })`.
  - `runtime: "node"`, `build.external: ["pg"]`, `@trigger.dev/*` pinned exactly, CLI run under Node.
  - Rotate everything that was ever in Trigger.dev env.
