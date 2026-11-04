# Self-host stack research: zero-cache, Fly, Cloud Zero, Trigger.dev, and comparable self-host packaging

## Answers (2026-11-03)

1. **zero-cache deployment.**
   - **Topology and image.** You can run zero-cache as one node (the "Minimum Viable Strategy") or as several: one replication-manager plus N view-syncers ([self-host](https://zero.rocicorp.dev/docs/self-host)). The image is `rocicorp/zero:1.11.3`, also published as `ghcr.io/rocicorp/zero:1.11.3`.
   - **Required env vars.** Only `ZERO_UPSTREAM_DB` is always required. `ZERO_ADMIN_PASSWORD` is also required when `NODE_ENV=production` ([config](https://zero.rocicorp.dev/docs/zero-cache-config)). In practice you also set `ZERO_CVR_DB`, `ZERO_CHANGE_DB`, `ZERO_REPLICA_FILE`, `ZERO_QUERY_URL` and `ZERO_MUTATE_URL`.
   - **Volume.** The replica is a SQLite file. If it is lost, zero-cache re-replicates everything from Postgres on the next start. Fly's root filesystem is ephemeral, so on Fly you need a volume.
   - **Sizing.** Rocicorp gives no CPU or memory guidance in prose. The only figures are in its SST examples: 1 vCPU / 2 GB for a single node; 2 vCPU / 4 GB for a view-syncer.
   - **Fly example.** `iad`, `kill_timeout=300`, internal port 4848, `auto_stop_machines="off"`, `min_machines_running=1`, a `/keepalive` check every 5s with a 10m grace period, and a `zero_data` volume mounted at `/data`.
2. **Smallest Fly machine.**
   - **Prices in `iad`, per 30 days** ([Fly pricing](https://fly.io/docs/about/pricing/)): shared-cpu-1x is $2.19 at 256MB, $3.69 at 512MB and $6.70 at 1GB. shared-cpu-2x with 2GB is $13.39. shared-cpu-1x with 2GB comes to $12.70, which I computed from the formula published on the same page (the page does not list it directly).
   - **Volume.** $0.15/GB/month, so $0.15 for 1 GB and $1.50 for 10 GB.
   - **Rocicorp's position.** Rocicorp publishes no minimum memory figure.
   - [INFERENCE] **Recommendation.** The cheapest machine I would run is shared-cpu-1x at 1GB with a 1–3 GB volume (about $6.85–$7.15/mo). The safer default, matching Rocicorp's own single-node example, is 2GB ($12.70–$13.39).
3. **Cloud Zero.** It is generally available and onboarding via a form ([zero.rocicorp.dev pricing](https://zero.rocicorp.dev/#pricing)). It runs on PlanetScale Postgres; the PlanetScale setup docs refer to the "Zero Cloud instance ID" ([connecting-to-postgres](https://zero.rocicorp.dev/docs/connecting-to-postgres#planetscale-for-postgres)).

   | Plan | Price | Includes | Extras |
   |---|---|---|---|
   | Hobby | $30/mo | 10 GB storage, 3 shared vCPU, best-effort monitoring, Discord support | $0.20/GB extra storage |
   | Professional | $300/mo | 100 GB storage, 7 dedicated vCPU, 24/7 monitoring, SLA, shared Slack channel | $0.20/GB storage; $50 per extra vCPU |
   | BYOC (runs in your AWS account) | $1000/mo + AWS costs | 10 vCPU | $20 per extra vCPU |
4. **Trigger.dev v4 self-hosting** ([overview](https://trigger.dev/docs/self-hosting/overview), [docker](https://trigger.dev/docs/self-hosting/docker), [k8s](https://trigger.dev/docs/self-hosting/kubernetes)).
   - **Options.** Docker Compose, or the official Helm chart for Kubernetes.
   - **Services.** webapp, Postgres, Redis, ClickHouse, a registry, MinIO, s2, and Electric (Compose only). The worker side is the supervisor plus a docker-socket-proxy.
   - **Minimum resources.** On Compose: 3 vCPU / 6 GB for the webapp machine and 4 vCPU / 8 GB for the worker machine. On Kubernetes: 6 vCPU / 12 GB in total.
   - **Missing compared with Cloud.** Warm starts, auto-scaling, checkpoints and dedicated support.
   - **License.** Apache-2.0.
5. **How Twenty and Cal.com package self-hosting.**
   - **Twenty** ([docs](https://docs.twenty.com/developers/self-host/capabilities/docker-compose)):
     - One `docker-compose.yml` with four services: server and worker (both from the same `twentycrm/twenty` image), `postgres:16`, and redis.
     - A `.env.example`, a one-line `install.sh`, and a minimum of 2 GB RAM.
     - OAuth and other integrations are configured in an admin panel.
   - **Cal.com** now steers self-hosters to **Cal.diy**: the `calcom/cal.com` repo redirects to `calcom/cal.diy`.
     - Cal.diy is an MIT-licensed community edition with enterprise features removed, and is "strictly recommended for personal, non-production use" ([cal.diy](https://www.cal.diy/)).
     - Its compose file has postgres, redis, the web app, an API v2 service and Prisma Studio.
6. **Dependencies without a usable self-host option, and what a self-hoster must bring.**
   - **Composio.** Self-hosting is available only as an Enterprise arrangement. A self-hoster needs a Composio account and API key; the Hobby plan is $0.
   - **Polar.** It is a merchant of record, which cannot be self-hosted in any meaningful way (the code is Apache-2.0). A self-hoster doesn't need it.
   - **AI providers.** A self-hoster brings their own API keys (OpenAI, Anthropic, Gemini, OpenRouter), or runs a local model through `@tanstack/ai-ollama`.
   - **treg.to.** The code can be self-hosted under Apache-2.0 with extra terms. A self-hoster needs either a treg.to token with a prepaid balance, or a self-hosted registry plus their own provider keys.
   - **Apify.** It is SaaS only. A self-hoster needs an Apify API token; the free plan includes $5/mo of usage.

---

## 1. zero-cache deployment (v1.11.3)

Source for this section unless noted: [zero.rocicorp.dev/docs/self-host](https://zero.rocicorp.dev/docs/self-host).

### Topology
- zero-cache has two parts. The **replication-manager** (always exactly 1) owns the Postgres replication slot and backs up the replica. **View-syncers** (N of them) serve client queries from a SQLite replica.
- **Single node** ("Minimum Viable Strategy"): everything runs in one container. It is "the least expensive way to run Zero, and it can take you surprisingly far."
- **Multi-node** ("Maximal Strategy"):
  - The replication-manager runs with `ZERO_NUM_SYNC_WORKERS=0` and is reachable only on the private network at port 4849.
  - View-syncers set `ZERO_CHANGE_STREAMER_URI` and are public on port 4848.
  - `ZERO_LITESTREAM_BACKUP_URL` (S3 or S3-compatible storage) is **required** on the replication-manager in this setup ([config](https://zero.rocicorp.dev/docs/zero-cache-config#litestream-backup-url)).
  - Running several view-syncers calls for sticky sessions.
- **Images:** `rocicorp/zero:1.11.3` on Docker Hub and `ghcr.io/rocicorp/zero:1.11.3` on GHCR.

### Environment variables ([config](https://zero.rocicorp.dev/docs/zero-cache-config))

| Var | Status | Notes |
|---|---|---|
| `ZERO_UPSTREAM_DB` | **required** | Must be a direct connection to Postgres, not through pgbouncer. Requires Postgres 15+ with `wal_level=logical`. |
| `ZERO_ADMIN_PASSWORD` | required when `NODE_ENV=production` | Protects the inspector and `/statz`. |
| `ZERO_CVR_DB`, `ZERO_CHANGE_DB` | optional (default to the upstream DB) | The docs say to use a pooler in production. |
| `ZERO_REPLICA_FILE` | optional (default `zero.db`) | Put it on the volume, e.g. `/data/replica.db`. |
| `ZERO_QUERY_URL`, `ZERO_MUTATE_URL` | needed for custom queries and mutators | These point at the app's API. |
| `ZERO_NUM_SYNC_WORKERS` | optional | Defaults to `max(1, availableParallelism() - 1)`, which reserves one core for the replicator. |
| `ZERO_APP_ID`, `ZERO_UPSTREAM_PG_REPLICATION_SLOT_FAILOVER` | optional | Failover is relevant to PlanetScale high availability (see below). |

### Volume and replica lifecycle
- From the config docs: the replica "can be lost, but if it is, zero-cache will have to re-replicate next time it starts up" ([config](https://zero.rocicorp.dev/docs/zero-cache-config#replica-file)).
- From the self-host docs: "If the replica is missing or a litestream restore fails, the replication-manager will resync the replica from upstream on the next start."
- **What a restart without a volume costs.** Every restart or deploy does a full initial sync from Postgres. The docs suggest a 10-minute startup grace period. The initial sync uses 5 table-copy workers by default, each buffering about 10 MB, and it adds load on the upstream.
- **Why Fly needs a volume.** Fly root filesystems "are ephemeral" ([Fly volumes](https://docs.fly.io/volumes/overview/)).
- **Backups on a single node.** A Litestream backup is optional there. It is an alternative to a volume, but it needs S3.
- **Disk performance.** The docs advise optimizing disk IOPS for the replica, because it is a main bottleneck for hydration.
- **VACUUM.** A VACUUM needs disk space equal to twice the database size ([config](https://zero.rocicorp.dev/docs/zero-cache-config#replica-vacuum-interval-hours)).

### CPU and memory guidance
- **No prose guidance.** I searched the self-host, config, when-to-use, status, slow-queries, replication and otel pages for memory, RAM, GB and vCPU. None gives a minimum.
- **Implicit sizing in the official examples:**
  - Single node on SST: `cpu: '1 vCPU', memory: '2 GB'`.
  - Multi-node: replication-manager at 1 vCPU / 2 GB, view-syncer at 2 vCPU / 4 GB.
  - The Kubernetes single-node example uses a 20Gi PVC.
- **Related statements:**
  - "Some hosting providers scale IOPS with vCPU" ([slow queries](https://zero.rocicorp.dev/docs/debug/slow-queries)).
  - Zero is recommended for datasets under ~100 GB ([when-to-use](https://zero.rocicorp.dev/docs/when-to-use)).

### The official Fly.io single-node example (`fly.toml`)
```toml
app = "zero-cache"
primary_region = "iad"
kill_timeout = 300
[build]  image = "rocicorp/zero:1.11.3"
[http_service]  internal_port = 4848, force_https = true, auto_stop_machines = "off", min_machines_running = 1
[[http_service.checks]]  protocol="https", path="/keepalive", interval="5s", timeout="5s", grace_period="10m"
[mounts]  source = "zero_data", destination = "/data"
[env]  ZERO_UPSTREAM_DB=postgresql://…@db.internal:5432/zero
       ZERO_CVR_DB / ZERO_CHANGE_DB=postgresql://…@pgbouncer.internal:5432/zero
       ZERO_ADMIN_PASSWORD, ZERO_QUERY_URL, ZERO_MUTATE_URL, ZERO_ENABLE_CRUD_MUTATIONS="false"
       ZERO_REPLICA_FILE="/data/replica.db"
```
- The snippet above is condensed. The official example sets no `[[vm]]` size, so Fly's default applies.
- In the multi-node Fly example, the replication-manager has no `[http_service]`, only a top-level `[checks]` on port 4849. The view-syncer adds `ZERO_CHANGE_STREAMER_URI=ws://zero-replication-manager.internal:4849/`.

### PlanetScale Postgres notes ([connecting-to-postgres](https://zero.rocicorp.dev/docs/connecting-to-postgres#planetscale-for-postgres))
- Connect with the `default` role. User-defined roles cannot create replication slots.
- Raise `max_connections` to at least 100; the default is 25.
- Use a direct URL for `ZERO_UPSTREAM_DB` and pooled URLs for the CVR DB, the change DB and the API.
- **High availability.** Without `ZERO_UPSTREAM_PG_REPLICATION_SLOT_FAILOVER=true` and the slot-registration script from those docs, a PlanetScale failover drops the replication slot. Every replica then resyncs from scratch.

## 2. Smallest Fly machine for zero-cache (database under 1 GB)

Fly prices for `iad` (Fly's lowest-priced region) assume 30 days of continuous running ([Fly pricing](https://fly.io/docs/about/pricing/)):

| Machine | $/30 days | Source |
|---|---|---|
| shared-cpu-1x, 256MB | $2.19 | Listed on the pricing page |
| shared-cpu-1x, 512MB | $3.69 | Listed on the pricing page |
| shared-cpu-1x, 1GB | $6.70 | Listed on the pricing page |
| shared-cpu-1x, 2GB | **$12.70** | Computed (see below) |
| shared-cpu-2x, 2GB | $13.39 | Listed on the pricing page |
| Volume | $0.15/GB/mo, so 1 GB = $0.15 and 10 GB = $1.50 | Listed on the pricing page |
| Volume snapshots | $0.08/GB/mo; first 10 GB free | Listed on the pricing page |

- **Where $12.70 comes from.** The pricing page's region calculator ships these constants in its page source: `PRICE_PER_VCPU_SECOND.shared = 8.465e-7`, `RAM_PRICE_PER_GB_SECOND = 2.316e-6`, and `INCLUDED_RAM_GB_PER_VCPU.shared = 0.25`, with an `iad` markup of 1.
  - The formula is (CPU cost + RAM above 0.25 GB × RAM rate) × 2,592,000 seconds = (8.465e-7 + 1.75 × 2.316e-6) × 2,592,000 = $12.70.
  - The same formula reproduces all four listed prices: $2.19, $3.69, $6.70 and $13.39.
  - Extra RAM is $6.00/GB/month.
- **Volume pricing detail.** Volumes are billed on provisioned size, including while the machine is stopped.
- **Fly's own advice on volumes.** Fly recommends at least two volumes per app ([volumes](https://docs.fly.io/volumes/overview/)). For zero-cache, the replica can be rebuilt from Postgres, so a single volume risks only a resync, not data loss.

**Rocicorp's minimum memory statement:** none found. I checked the pages listed in §1 and searched the config reference.

**[INFERENCE] Reasoning from the documented components:**
- **256MB is not viable, and 512MB is marginal.** One shared vCPU gives `max(1, 1-1) = 1` sync worker. The docs describe sync workers as separate "processes", so the container runs a main process, a replicator/change-streamer and at least one sync worker. Each is its own Node process with its own V8 heap. Initial sync adds about 5 × 10 MB of copy buffers. Each client group keeps its query pipelines in memory.
- **1GB is the realistic floor** for a database under 1 GB with a small team: $6.70 plus a 1–3 GB volume at $0.15–$0.45, so about $6.85–$7.15/mo.
- **2GB matches Rocicorp's only sized single-node example** (SST, 1 vCPU / 2 GB) and is the safer default: $12.70 on shared-cpu-1x or $13.39 on shared-cpu-2x. shared-cpu-2x gives 1 sync worker plus a core for the replicator, which matches the default worker formula.
- **Shared CPUs.** IOPS scale with vCPU on some hosts, and shared CPUs are throttled. Watch hydration latency before you upsize memory.
- **Unverified.** I did not load-test this; no smoke test of a 512MB or 1GB machine was run.

## 3. Cloud Zero (as of 2026-11-03)

Sources: the [Cloud Zero docs page](https://zero.rocicorp.dev/docs/cloud-zero), which says only "We recommend deploying on Cloud Zero for most users… fully managed", and the [pricing section](https://zero.rocicorp.dev/#pricing).

- **Hobby: $30/mo.** Runs in Rocicorp's AWS account. 10 GB storage, 3 shared vCPU, support via public Discord, best-effort monitoring. Extra storage is $0.20/GB.
- **Professional: $300/mo.** 100 GB storage, 7 dedicated vCPU, a shared Slack channel, 24/7 monitoring and an SLA ([SLA doc](https://www.notion.so/replicache/Cloud-Zero-Professional-SLA-31f3bed8954580aca461dd511759506f)). Extra storage is $0.20/GB; each extra vCPU is $50.
- **BYOC: $1000/mo plus AWS costs.** Runs in your own AWS account, with "limited privileges" for Rocicorp. Includes 10 vCPU; each extra vCPU is $20. 24/7 monitoring and an SLA.
- **Availability.** The pricing section says "Now Onboarding — answer a few questions… we'll get you running on Cloud Zero today", through a form at [tally.so/r/XxqRvz](https://tally.so/r/XxqRvz). There is no self-serve signup page.
- **PlanetScale support.**
  - PlanetScale for Postgres is a supported provider.
  - The PlanetScale failover script says: "`APP=""` # your ZERO_APP_ID — on Zero Cloud this is your instance ID" ([connecting-to-postgres](https://zero.rocicorp.dev/docs/connecting-to-postgres#planetscale-for-postgres)). That means Rocicorp documents Cloud Zero running against PlanetScale.
  - The same requirements as self-hosting apply: the `default` role, `max_connections` of at least 100, and slot failover.
- **Terms** ([rocicorp.dev/terms](https://rocicorp.dev/terms)): new terms take effect on 2026-11-16 for existing accounts.
  - The AUP bars you from "resell the Hosted Service itself, or put your own name on it and sell access to it."
  - [INFERENCE] A CRM that uses Cloud Zero internally is not reselling Zero.
  - Rocicorp keeps no backups for you; your database is the source of truth.
- **Unverified:**
  - Exactly what "storage" meters (replica, CVR or change DB).
  - The shared-vCPU footnote, which sits behind a JS popover.
  - Which AWS regions are offered.
  - Connection or client limits.

  I fetched the HTML of the pricing section, but the popover text is not in it.

## 4. Trigger.dev v4 self-hosting

Sources: [overview](https://trigger.dev/docs/self-hosting/overview), [Docker Compose](https://trigger.dev/docs/self-hosting/docker), [Kubernetes](https://trigger.dev/docs/self-hosting/kubernetes).

- **Docker Compose**
  - Prerequisites: Docker 20.10+ and Compose 2.20+.
  - The stack has two parts, which can run on one machine or be split. The docs warn the guide "alone is unlikely to result in a production-ready deployment."
  - `hosting/docker/webapp/docker-compose.yml` ([repo](https://github.com/triggerdotdev/trigger.dev/tree/main/hosting/docker)) defines: `webapp`, `postgres:14`, `redis:7`, `electricsql/electric:1.2.4`, `clickhouse/clickhouse-server:26.2`, `registry:2`, `minio`, and `s2` (with an `s2-init` container).
  - `worker/docker-compose.yml` defines `supervisor` and `docker-socket-proxy`.
  - A `generate-secrets.sh` script fills in `.env`.
- **Kubernetes**
  - The official Helm chart is at `oci://ghcr.io/triggerdotdev/charts/trigger`. It needs Kubernetes 1.19+ and Helm 3.8+.
  - The "evaluation install" bundles Postgres, Redis, ClickHouse, MinIO and s2-lite in the cluster.
  - The "production install" requires external Postgres, Redis, ClickHouse and object storage, plus an external registry; the built-in registry is experimental.
  - The chart has no Electric; it uses the native realtime backend instead.
- **Minimum resources**
  - Compose: the webapp machine needs **3+ vCPU / 6+ GB**; the worker machine needs **4+ vCPU / 8+ GB**.
  - The worker also needs room for the tasks themselves, e.g. 10 concurrent `small-1x` runs = 5 vCPU / 5 GB.
  - Kubernetes: **6+ vCPU / 12+ GB** in total. Per component: webapp 1/2 GB, supervisor 1/1 GB, Postgres 1/2 GB, Redis 0.5/1 GB, ClickHouse 1/2 GB, object storage 0.5/1 GB (vCPU / RAM).
- **Missing compared with Cloud:** warm starts, auto-scaling, checkpoints (non-blocking waits) and dedicated support. Checkpoint support was dropped from self-hosting in v4.
- **Hardcoded limits when self-hosted:**
  - I/O packet length is 128KB.
  - Alerts, schedules, team members and preview branches are capped at 100M each.
  - Logs are never deleted.
  - Other limits can be configured through webapp env vars.
- **Other operational notes:**
  - Auth is by magic link (Resend, SMTP or SES), and optionally GitHub OAuth.
  - Telemetry is on by default; set `TRIGGER_TELEMETRY_DISABLED` to turn it off.
  - Pin the image tag to match your CLI version.
  - v3 is end of life: 4.5.0 is the last version that runs v3 tasks.
- **License:** Apache-2.0 ([LICENSE](https://github.com/triggerdotdev/trigger.dev/blob/main/LICENSE)).
- **[INFERENCE] Implication for openlangen.** A self-hosted Trigger.dev needs at least 7 vCPU / 14 GB by the documented minimums. That is far more than the rest of the openlangen stack. Self-hosters could instead use Trigger.dev Cloud, which has a free tier, or openlangen could offer a lighter job runner for the self-host edition.

## 5. How Twenty and Cal.com package self-hosting

### Twenty ([Docker Compose docs](https://docs.twenty.com/developers/self-host/capabilities/docker-compose), [setup](https://docs.twenty.com/developers/self-host/capabilities/setup))
- **Compose file** ([`packages/twenty-docker/docker-compose.yml`](https://github.com/twentyhq/twenty/blob/main/packages/twenty-docker/docker-compose.yml)):
  - `server` and `worker` both run `twentycrm/twenty:${TAG}`: one image with two roles.
  - `db` runs `postgres:16`; `redis` runs `redis`.
  - Volumes: `db-data` and `server-local-data`.
- **`.env.example`** ([file](https://github.com/twentyhq/twenty/blob/main/packages/twenty-docker/.env.example)):
  - `TAG`, `SERVER_URL`, `PG_DATABASE_*`, `REDIS_URL`.
  - `ENCRYPTION_KEY`. The docs warn that losing it loses every stored OAuth token.
  - `STORAGE_TYPE=local` or `s3`, with `STORAGE_S3_*` settings.
- **Install paths:** a one-line `install.sh` (pin a version with `VERSION=`), or a manual `curl` of the compose and env files.
- **Requirements:** at least 2 GB RAM; HTTPS for some browser features.
- **Configuration:**
  - Defaults to an admin panel backed by the database (`IS_CONFIG_VARIABLES_IN_DB_ENABLED=true`). Google and Microsoft OAuth for Gmail/Calendar sync are set there, and the self-hoster creates their own Google Cloud project.
  - Multi-workspace mode is env-only.
- **Docs set:** Docker Compose, Setup, Securing your instance, Upgrade guide, Troubleshooting ([developers index](https://docs.twenty.com/_llms/en/developers.txt)).
- **License:** AGPLv3 with an extra permission. Files marked `/* @license Enterprise */` are under a commercial license, and the SDK and UI packages are MIT ([LICENSE](https://github.com/twentyhq/twenty/blob/main/LICENSE)).

### Cal.com / Cal.diy ([cal.diy](https://www.cal.diy/), [docker docs](https://www.cal.diy/docker))
- **Repo redirect.** `github.com/calcom/cal.com` now 301-redirects to `calcom/cal.diy`, which describes itself as "a fork of Cal.com with all enterprise/commercial code removed", is "100% MIT-licensed" and needs "no license key" ([README](https://github.com/calcom/cal.diy)).
- **Positioning.** "Strictly recommended for personal, non-production use"; commercial on-prem is sales-only. Teams, Organizations, Workflows, Routing Forms, SAML/SCIM and Insights are missing compared with Cal.com.
- **Compose services** ([docker-compose.yml](https://github.com/calcom/cal.diy/blob/main/docker-compose.yml)):
  - `database` (postgres) and `redis`.
  - `calcom` (image `calcom/cal.diy`; `NEXT_PUBLIC_*` values are build arguments baked into the image).
  - `calcom-api` (API v2, built from source).
  - `studio` (Prisma Studio, optional; the file says to remove it in production).
- **Required secrets and settings:** `NEXTAUTH_SECRET`, `CALENDSO_ENCRYPTION_KEY`, `DATABASE_URL` and `NEXT_PUBLIC_WEBAPP_URL`. Changing a public URL requires rebuilding the image.
- **Docs set:** Installation, Database Migrations, Upgrading, Docker, per-app setup (Google and others), and deployment guides for AWS, Azure, Elestio, GCP, Northflank, Railway, Render and Vercel.

### [INFERENCE] Patterns worth copying for openlangen's bill of materials
- One app image that runs as both web server and worker, selected by command (Twenty).
- One `docker-compose.yml` plus a `.env.example` plus a secret generator (Twenty, Trigger.dev).
- Integration credentials entered in an admin panel rather than env vars (Twenty).
- A stated RAM minimum.
- Upgrade and troubleshooting pages from day one.
- Cal.com's retreat to a "non-production" fork is the warning case: a self-host edition that diverges from the hosted product loses trust.

## 6. Dependencies without a self-host option, and what a self-hoster must bring

| Dependency | Self-host option | What a self-hoster must bring |
|---|---|---|
| **Composio** | Only as an Enterprise arrangement ("Self-hosted deployment… Enterprise arrangement, with Helm deployment support"; private VPC and customer-managed keys are also by arrangement) ([token custody](https://docs.composio.dev/docs/security/token-custody)). There is no self-serve self-host. | A Composio account and project API key. **Hobby: $0** for 100K tool calls/mo, of which up to 20K can use Composio-managed apps, plus 1K connected accounts free on managed apps. **Pro: $29/mo** ([pricing](https://composio.dev/pricing)). Optionally, their own OAuth app through a custom auth config, for branding, scopes and quota. Composio still stores the tokens either way. |
| **Polar** | The code is open source (Apache-2.0, [repo](https://github.com/polarsource/polar)), but the merchant-of-record service (tax, VAT, payouts) is Polar's hosted business ([MoR docs](https://polar.sh/docs/merchant-of-record/introduction)). | [INFERENCE] Nothing. Hosted billing doesn't apply to a self-host edition; turn billing off. |
| **AI model providers** | None for the hosted model APIs. Local models run through the `@tanstack/ai-ollama` adapter ([npm](https://www.npmjs.com/package/@tanstack/ai-ollama), v1.0.1; TanStack AI is MIT-licensed, [repo](https://github.com/TanStack/ai)). | Their own provider API key: OpenAI, Anthropic, Gemini or OpenRouter (`@tanstack/ai-openai`, `-anthropic`, `-gemini` and `-openrouter` are all on npm), or an Ollama host. |
| **treg.to** | The registry server can be self-hosted (`pip install "tools-registry[server]"`). License: Apache 2.0 with extra terms; self-hosting inside your own organization is "encouraged", but redistributing it as a competing hosted registry is barred ([README](https://github.com/superdesigndev/treg/blob/main/README.md)). The catalog's provider accounts and prepaid balance exist only on treg.to. | Either a treg.to token plus a prepaid balance (new verified accounts get $1 of credit once, per the treg skill docs at [treg.to/skill.md](https://treg.to/skill.md)), or a self-hosted registry with their own provider keys. **Unverified:** whether the catalog works in a self-hosted registry without treg's provider accounts; the README doesn't say. Building treg into a product with pass-through billing is allowed without permission. |
| **Apify** | None found. It is a SaaS platform; I checked [docs.apify.com/llms.txt](https://docs.apify.com/llms.txt) for "self-host" and found nothing. The open-source Crawlee and SDK let you run your own scrapers, but not Store Actors with Apify proxies. | An Apify account and API token. **Free plan: $0** with $5/mo of usage. **Starter: $19/mo.** Compute units cost $0.2 each on Free and Starter ([pricing](https://apify.com/pricing)). Store Actors add per-result fees. |

**Also outside openlangen's own containers** (these are self-hostable, not lock-in):
- **Postgres:** v15+ with logical replication, needed for Zero ([connecting-to-postgres](https://zero.rocicorp.dev/docs/connecting-to-postgres)).
- **zero-cache:** open source, Apache-2.0 ([rocicorp/mono](https://github.com/rocicorp/mono)).
- **Trigger.dev:** Apache-2.0; see §4 for its resource bill.
- **Google Workspace / Microsoft 365:** the self-hoster's own mailboxes, connected through Composio.
