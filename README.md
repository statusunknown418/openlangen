# openlangen

This project was created with [Better-T-Stack](https://github.com/AmanVarshney01/create-better-t-stack), a modern TypeScript stack that combines React, TanStack Start, Self, ORPC, and more.

## Features

- **TypeScript** - For type safety and improved developer experience
- **TanStack Start** - SSR framework with TanStack Router
- **TailwindCSS** - Utility-first CSS for rapid UI development
- **App-local UI** - Native HTML controls and application-owned styles
- **oRPC** - End-to-end type-safe APIs with OpenAPI integration
- **Drizzle** - TypeScript-first ORM
- **PostgreSQL** - Database engine
- **Authentication** - Better-Auth
- **Biome** - Linting and formatting
- **Husky** - Git hooks for code quality
- **Turborepo** - Optimized monorepo build system

## Getting Started

First, install the dependencies:

```bash
bun install
```

## Database Setup

This project uses PostgreSQL with Drizzle ORM.

1. Make sure you have a PostgreSQL database set up.
2. Set `DATABASE_URL` (pooled) and `DATABASE_DIRECT` (direct) in `apps/web/.env`. For PlanetScale URLs, keep `sslmode=verify-full` and remove `sslrootcert=system` from both. The Node `pg` driver treats `system` as a filename; without that parameter it verifies the server using Node's trusted CAs.

3. Apply the committed migrations over the direct connection (`DATABASE_DIRECT`) using the role that owns the existing tables:

```bash
bun run db:migrate
```

Schema changes go through migrations: edit `packages/db/src/schema/`, run `bun run db:generate`, commit the new folder in `packages/db/src/migrations/`, then `bun run db:migrate`. Don't use `db:push` on a shared database.

Then, run the development server:

```bash
bun run dev
```

Open [http://localhost:3001](http://localhost:3001) in your browser to see the fullstack application.

## Run the full stack locally

To run the full realtime stack locally (Postgres 18 with `wal_level=logical`, `rocicorp/zero:1.12.0` on port `4848`, and the web app on port `3001`) using either Apple `container` or Docker Compose (`compose.dev.yaml`, separate from MVP 7's self-host compose file):

```bash
bun run dev:local
```

This runs the required startup sequence automatically:

1. Starts local Postgres 18 on `127.0.0.1:54328` (`wal_level=logical`).
2. Runs `bun run db:migrate` against that database so the `zero_app` publication exists before zero-cache's first sync.
3. Starts `rocicorp/zero:1.12.0` on `http://localhost:4848` with the SQLite replica stored on a named volume (`openlangen_dev_zero_replica`), `ZERO_APP_PUBLICATIONS=zero_app`, `ZERO_ENABLE_CRUD_MUTATIONS=false`, and `ZERO_QUERY_URL`/`ZERO_MUTATE_URL` pointing at the dev server on port `3001`.
4. Starts the web app at [http://localhost:3001](http://localhost:3001) with `DATABASE_URL`, `DATABASE_DIRECT`, and `ZERO_CACHE_URL` pointing at the local services.

### Signing in locally

With `NODE_ENV=development` and `RESEND_API_KEY` unset (default in `dev:local`), Better Auth prints each sign-in email code directly to the dev server console as `Email code for <email>: <code>`. Enter any email address on `/sign-in`, copy the code from the console, and you will land on your seeded workspace's Deals board (`/w/<slug>/deals`).

### Adding test members (`member` and read-only `viewer`)

Once you have a workspace slug, add a plain `member` (can move deals, cannot rename modules) and a custom `viewer` role (`deal: read` only, created through Better Auth's dynamic access control API) with:

```bash
bun run dev:add-members <workspace-slug>
```

By default this creates/adds `member@example.test` and `viewer@example.test` (override with `--member-email` / `--viewer-email`). Sign in as either user in a second browser window using the email code printed to the dev server console.

### Resetting the local Zero replica

To drop the `zero-cache` SQLite replica volume and force a fresh initial sync on the next `bun run dev:local`:

```bash
bun run dev:local:reset
```

## UI Customization

Use `Button` from `@/components/ui/button` for web app actions. Set `type="submit"` for form submissions; other buttons default to `type="button"`. For navigation styled as a button, use `render={<Link to="…" />}` to keep the anchor semantics.

- Change design tokens in `apps/web/src/index.css` and button variants in `apps/web/src/components/ui/button.tsx`.
- Update application components in `apps/web/src/components/`.
- The shadcn CLI configuration in `apps/web/components.json` targets app-local styles, components, and utilities.

## Environment Configuration

Each app owns its environment schema in `.env.schema`. Varlock generates `src/env.ts` during installation; run `bun run env:generate` after changing a schema. Commit schemas, and keep secrets in ignored env files or your deployment platform.

Import the generated `ENV` accessor in application code. Shared database and auth packages receive configuration or initialized clients from the application. See [Varlock's monorepo guide](https://varlock.dev/guides/monorepos/).

Bun's automatic env loading is disabled in `bunfig.toml`; the framework integration or server bootstrap loads Varlock. Node deployments must include Varlock and its dependencies alongside the app schema.

Run standalone Node/Bun tools that use Varlock from the owning app directory so they load that app's schema and env files. `env:generate` only generates TypeScript files; it does not initialize environment values in a subsequent command.

Polar billing is optional (ADR 0007). The Polar plugin loads only when `POLAR_ACCESS_TOKEN` and `POLAR_SUCCESS_URL` are both set; setting only one fails startup with the missing name. Without them the workspace page hides the plan and billing buttons.

Sign-in is passwordless: an email code, Google, or a passkey added in account settings. `RESEND_API_KEY` and `AUTH_EMAIL_FROM` (an address on a Resend-verified domain) send the codes; `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` turn on "Continue with Google". All four are required in production (including `vite build`, which runs as production) and optional in development and test. Without Resend, `NODE_ENV=development` prints each code to the dev server console as `Email code for <email>: <code>`.

## Deployment

### Alchemy

- Target: Axiom observability
- Configure provider accounts: `cd packages/infra && bunx alchemy profile edit --add Axiom`
- Dev: bun run dev
- Deploy: bun run deploy:infra
- Destroy: bun run destroy

`alchemy profile edit` stores the Axiom credentials in the `default` profile under `~/.alchemy`. Use an Axiom personal access token plus org ID (or an API token allowed to create datasets and API tokens). If `CI=true` is set, Alchemy ignores profiles and reads `AXIOM_TOKEN`/`AXIOM_API_KEY` from the environment instead.

Stages are personal by default: `alchemy dev` uses `dev_<username>`, while `alchemy deploy`/`destroy` use `live_<username>`. Neither touches `preview` or `production`; those require an explicit `--stage`. For production, run the deploy from `packages/infra`:

```bash
cd packages/infra && bunx alchemy deploy --stage production
```

Alchemy creates a stage-specific Axiom dataset and a least-privilege ingest token. `dev` injects the credentials into the observed apps without writing the token to an env file.
Link the Vercel project before the Alchemy deploy. Deploy from `packages/infra` with `alchemy deploy --stage preview` or `alchemy deploy --stage production` to sync Axiom credentials to the matching Vercel environment. Personal stages do not change shared Vercel credentials.

### Vercel Services

- Target: web + server
- Config: `vercel.json`
- Link the project first: bun run deploy:setup
- Local Vercel dev: bun run dev:vercel
- Sync preview env: bun run env:preview
- Sync production env: bun run env:production
- Dry-run check (no upload): bun run deploy:check
- Preview deploy: bun run deploy
- Production deploy: bun run deploy:prod
  Vercel Services share project environment variables, but deploys do not upload local `.env` files automatically. Link the project with `vercel link`, then run the env sync command before your first deploy (otherwise the deployment starts with no env vars), or pass one-off envs with `vercel deploy -e KEY=value`.
  Pass Vercel CLI flags to the env sync command directly, for example: `bun run env:production --scope your-team`.

For more details, see the guide on [Deploying to Vercel](https://www.better-t-stack.dev/docs/guides/vercel).

## Testing

The only containerized local service is the disposable test Postgres. On Apple silicon with macOS 26 or later, install [Apple `container`](https://github.com/apple/container) and start its runtime. No Docker or Compose plugin is needed:

```bash
brew install container
container system start --enable-kernel-install
```

On other platforms, or on Macs without `container`, start Docker with Compose instead. Use one runtime at a time; both publish the same loopback port.

```bash
bun run test
```

`bun run test` starts or reuses Postgres 18 on `127.0.0.1:54329`, waits until it is ready, then runs `turbo run test` (Vitest under Node; never use `bun test`). `bun run services:up` starts the database without running tests. Both runtimes use the image and settings in `packages/testing/compose.yaml`, including `wal_level=logical`.

To discard the test database, run `container stop openlangen-test-postgres` on Apple or `docker compose -f packages/testing/compose.yaml down` on Docker. The data lives in memory; do not use this database for persistent development records.

- Config comes from varlock's `test` environment: `apps/web/.env.test` holds committed, non-secret values. No Polar, Resend, Google or Anthropic credentials are needed.
- Each database-backed package run gets a fresh `openlangen_test_<random>` database built only from the committed migrations, dropped afterwards. The harness accepts only `postgres://` or `postgresql://` URLs with `localhost` or `127.0.0.1` as the host (including query-string host overrides), and fails if `wal_level` isn't `logical`.
- `@openlangen/testing` exports `getTestDb()`, `getTestAuth()`, `getSentCode(email)`, `requestAuth(path, init?)`, `requestRpc(path, input, headers)`, `cookiesFrom(response)`, `createSignedInUser(overrides?)`, `createTestWorkspace(headers, overrides?)`, `addTestMember(workspaceId, role)` and `createTestApiKey({ workspace, headers, access })`. Helpers send real `Request`s to Better Auth's handler or the app's RPC handler, with a unique email and slug per call, so tests never share fixtures or truncate. `createSignedInUser` signs up through the email-code endpoints and returns `{ user, headers, workspace }`; codes come from Better Auth's test-utils capture, never from Resend.
- A package that tests against the database copies `packages/testing/.env.schema` (it imports `apps/web`'s values), sets its `test` script to `NODE_ENV=test varlock run -- vitest run`, and adds `globalSetup: ["@openlangen/testing/global-setup"]` to its `vitest.config.ts`.
- Integration tests for `@openlangen/auth` live in `packages/testing/test/auth/`. The harness depends on the auth package, so putting them in `packages/auth` would make a dependency cycle that Turbo refuses.

CI (`.github/workflows/ci.yml`) runs `bun run check`, `bun run check-types` and the tests on every pull request and push to `main`, against a throwaway Postgres service container and with no secrets.

## Git Hooks and Formatting

- Initialize hooks: `bun run prepare`
- Run checks: `bun run check`

Zed uses `.zed/settings.json` to run Biome formatting and code actions on save for JavaScript, TypeScript, and TSX. Install the [Biome extension](https://zed.dev/docs/languages/biome) and run `bun install` first.

If save formatting stops, run `bunx biome rage` from the repository root and check that the configuration loads without errors. An invalid lint rule can disable formatting as well as linting.

## Project Structure

```
openlangen/
├── apps/
│   └── web/         # Fullstack application (React + TanStack Start)
├── packages/
│   ├── api/         # API layer / business logic
│   ├── auth/        # Authentication configuration & logic
│   ├── db/          # Database schema, migrations & queries
│   ├── core/        # Actions behind can(): moveDealToStage, reads, seedWorkspace
│   ├── id/          # Prefixed IDs: newId(model), isId(model, value)
│   └── testing/     # Test harness (dev only) and auth integration tests
```

## Available Scripts

- `bun run dev`: Start all applications in development mode
- `bun run dev:local`: Start local Postgres 18, migrate, start `rocicorp/zero:1.12.0`, and run the web app
- `bun run dev:local:reset`: Drop the local `zero-cache` replica volume
- `bun run dev:add-members <slug>`: Add `member` and custom read-only `viewer` users to a local workspace
- `bun run build`: Build all applications
- `bun run check-types`: Check TypeScript types across all apps
- `bun run services:up`: Start the local test Postgres without running tests
- `bun run test`: Start the test Postgres and run every package's tests
- `bun run db:push`: Push schema changes to database
- `bun run db:generate`: Generate a migration from schema changes
- `bun run db:migrate`: Apply committed migrations (direct connection)
- `bun run db:seed-workspaces`: Give every workspace without a pipeline the sample "Sales" pipeline and deals
- `bun run db:studio`: Open database studio UI
- `bun run check`: Run Biome formatting and linting
- `bun run deploy:setup`: Link this repo to a Vercel project (first-time setup)
- `bun run dev:vercel`: Run the Vercel Services dev environment locally
- `bun run env:preview`: Sync local env files to the Vercel preview environment
- `bun run env:production`: Sync local env files to the Vercel production environment
- `bun run deploy`: Create a Vercel preview deployment
- `bun run deploy:prod`: Deploy to Vercel production
- `bun run deploy:check`: Dry-run a deploy to preview framework detection and included files without uploading

## Public API

Workspace API keys are created by admins in **Settings → API keys** (`/w/<slug>/settings/api-keys`). Integrations send the key in the `x-api-key` header to the versioned API under `/api/v1`. The reference is at `/api/v1/docs` and the OpenAPI document at `/api/v1/openapi.json`.

## Better Auth Schema Generation

After changing auth plugins or schema options, run `bun run auth:generate` from the project root. The script runs the Better Auth CLI (`auth`, pinned to 1.7.12 like `better-auth`) through `varlock run` from the owning app directory, loading the auth instance from `src/services.ts`. Review the schema changes, then run `bun run db:generate` and commit the migration.

## IDs

Every ID is `<prefix>_<cuid2>` (for example `usr_…`, `org_…`, `deal_…`), made by `newId(model)` from `@openlangen/id`; `isId(model, value)` checks one. Better Auth uses it through `advanced.database.generateId`, and a model without a prefix throws. A change that adds a table, enables a Better Auth model or mints a new kind of ID adds its prefix to `ID_PREFIXES` in the same change.

## License

This project is licensed under the [GNU Affero General Public License v3.0](LICENSE) (`AGPL-3.0-only`).
