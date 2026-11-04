## Answers (2026-11-04)

This builds on [trigger-dev-for-self-hosters.md](trigger-dev-for-self-hosters.md), [job-runners-and-cold-email.md](job-runners-and-cold-email.md) and [jobs-database-safety.md](jobs-database-safety.md). Trigger.dev facts from those files are not repeated. All pages were fetched on 2026-11-04. `Unverified:` means I could not confirm something; `[INFERENCE]` marks my own reasoning.

### 1. Hatchet Cloud pricing and limits

Hatchet now has two plans: **Pay-as-you-go** ("$0 to start") and **Custom** ("Let's talk"). Pay-as-you-go has a no-card tier and a card-on-file tier. The [announcement](https://hatchet.run/announcement/pay-as-you-go-pricing) (Sep 29 2026) says: "We're going from four plans to two", "retiring Team, Starter, and Growth plans". The price per run "is increasing, from $10 to $30 per million".

The table below is from the [pricing page](https://hatchet.run/pricing), quoted verbatim.

| Limit | PAYG, no card | PAYG, card on file | Custom |
|---|---|---|---|
| Task runs | "2,000/day" | "1M/mo included then $30/M" | "Volume discounts" |
| Events | "2,000/day" | "1M/mo included then $5/M" | "Volume discounts" |
| Scheduled runs ("how many are scheduled at any given moment") | "100,000" | "1,000,000" | Custom |
| Workers ("connected at once") / worker slots | "10" / "2,000" | "100" / "10,000" | Custom / "Dedicated capacity" |
| Queue backlog | "10,000 tasks" | "1,000,000 tasks" | Custom |
| Webhooks / cron jobs | "10" / "10" | "100" / "1,000" | Custom |
| Active storage ("Task inputs and outputs held for 24 hours") | "500 MB included" | "10 GB included then $0.03/GB-hr" | Custom |
| Log and trace ingestion | "500 MB included" | "10 GB included then $0.0004/GB-hr" | "Custom, with export" |
| Retention ("run history, logs, and traces") | "1 day" | "7 days" | "90+ days" |
| Tenants / users | "1" / "3" | "10" / "50 included then $10/user" | Custom |
| Support | "Discord" | "Discord" | "Dedicated Slack" |

The pricing page also says: "A task can spawn another task, which counts as two task runs." "Hatchet doesn't bill for retries." "If you exceed your limit, tasks will get dropped and you will see errors when trying to create new tasks." The [terms](https://hatchet.run/policies/terms) add: "Provider may update Product pricing by giving at least 15 days notice".

Unverified: API request rate limits for Hatchet Cloud (tried the pricing page, the [rate-limits doc](https://docs.hatchet.run/v1/rate-limits), which covers task limits only, and the [FAQ](https://docs.hatchet.run/v1/faq)). The self-host engine has "`SERVER_API_RATE_LIMIT`, API rate limit per IP, `10`" over "`300s`" and "`SERVER_GRPC_RATE_LIMIT` … `1000`" ([config](https://docs.hatchet.run/self-hosting/configuration-options)); the Cloud values are unknown.

### 2. Where Hatchet runs our code

**Our own workers.** "Workers in Hatchet are the long-running processes that execute tasks" ([workers](https://docs.hatchet.run/v1/workers)). Under Cloud, "You bring: your worker processes" ([cloud vs OSS](https://docs.hatchet.run/v1/cloud-vs-oss)).

**What a worker needs.** A long-lived process: "Workers connect to the engine over bidirectional gRPC" ([architecture](https://docs.hatchet.run/v1/architecture-and-guarantees)), outbound only ("The worker connects out to Hatchet", [serverless](https://docs.hatchet.run/v1/serverless)). The SDK requires `"node": ">=22"` (npm `engines`). "The default slot count for workers in Hatchet is 100", and the docs advise against going "much past 250-300"; workers heartbeat "every **4 seconds**", and after "**30 seconds**" without one the engine "re-queues its in-flight tasks" ([FAQ](https://docs.hatchet.run/v1/faq)). Unverified: a memory figure (tried workers, FAQ, [Docker](https://docs.hatchet.run/v1/docker)). The architecture page lists as "Not a good fit": "Serverless-only runtimes (e.g. AWS Lambda / Cloud Functions) as your primary worker model".

**Managed compute.** [docs/v1/compute](https://docs.hatchet.run/v1/compute) still says "Hatchet Compute is available in Hatchet Cloud. All Free tier users with a linked card receive $5/month in free compute credits" ([getting started](https://docs.hatchet.run/v1/compute/getting-started)). It is absent from the current docs index ([llms.txt](https://docs.hatchet.run/llms.txt)) and the pricing page, with no per-machine price. Unverified: whether it is still offered, GA or beta, and its price. [INFERENCE] Its region codes (`ams`, `iad`…) are Fly.io's; the [sub-processors](https://hatchet.run/policies/subprocessors) list "Fly.io, Inc | Application runtime hosting".

**Triggering from a TanStack Start server function on Vercel.** TS SDK 1.34.0 added `@hatchet-dev/typescript-sdk/core`, exporting `HatchetCore`, "the application client for runtimes without gRPC: Cloudflare Workers, Vercel Functions, Deno, Bun, browsers and Node". It "issues unary Connect calls over the runtime's `fetch`"; 1.41.0 added the REST API to `/core` ([TS changelog](https://docs.hatchet.run/reference/changelog/typescript)). [INFERENCE] The Node gRPC client also works on Vercel's Node runtime but opens a connection per cold start, so use `/core`.

**HTTP workers on Vercel: yes, but not launched.** "A serverless endpoint lets Hatchet run your tasks by calling an HTTPS function you deploy … instead of you running a long-lived worker" ([serverless](https://docs.hatchet.run/v1/serverless)). It is gated ("Serverless endpoints must be enabled for your tenant. Until they are, creating an endpoint fails with `403`") and unannounced: a repo commit reads "docs: hide the serverless pages until they are announced" ([GitHub Actions](https://github.com/hatchet-dev/hatchet/actions/workflows/app.yml)), and `@hatchet-dev/serverless` is 0.2.0 (npm). Limits: request timeout "60 seconds by default and 600 seconds at most"; Vercel `maxDuration` "300 s on Hobby, up to 800 s on Pro"; durable tasks "need Fluid compute" ([Vercel guide](https://docs.hatchet.run/v1/serverless/vercel)). The guide covers a Next.js route and a standalone `vercelServer` function (in `api/` with a rewrite), not TanStack Start. "The token is tenant-wide, so a task holding it may trigger, cancel and observe any run of the tenant", and endpoints are "TypeScript only" ([LIMITATIONS.md](https://github.com/hatchet-dev/hatchet/blob/main/sdks/typescript-serverless/LIMITATIONS.md)).

### 3. Features side by side

Hatchet sources are the pages under docs.hatchet.run/v1/ named in each cell. Trigger.dev sources are its [triggering](https://trigger.dev/docs/triggering), [limits](https://trigger.dev/docs/limits), [scheduled](https://trigger.dev/docs/tasks/scheduled), [concurrency](https://trigger.dev/docs/queue-concurrency), [max-duration](https://trigger.dev/docs/runs/max-duration), [wait](https://trigger.dev/docs/wait), [idempotency](https://trigger.dev/docs/idempotency), [priority](https://trigger.dev/docs/runs/priority) and [replaying](https://trigger.dev/docs/replaying) docs.

| Feature | Hatchet | Trigger.dev v4 |
|---|---|---|
| Run at a future time | `task.schedule(runAt, input)` (scheduled-runs). "The scheduled time is when Hatchet **enqueues** the task, not when the run starts". Runs can be rescheduled or deleted. Unverified: maximum horizon | `delay` (a date or a duration). "There is no maximum on `delay`." |
| Cron: count, frequency | 10 (no card) / 1,000. 6-field cron with seconds, e.g. "`30 * * * * *`: Run at 30 seconds past every minute" (cron-runs). Unverified: cron timezone. Scheduled runs are "**always** stored and returned in UTC" | 10 / 100 / "1,000+ per project". Free crons run "no more than once per hour". `timezone` in IANA format |
| One at a time per mailbox | `concurrency: { expression: 'input.mailboxId', maxRuns: 1, limitStrategy: GROUP_ROUND_ROBIN }` (concurrency) | `concurrency: { perKey: 1 }` and `concurrencyKey: mailboxId` |
| 30/day per mailbox | `rateLimits: [{ dynamicKey: 'input.mailboxId', units: 1, limit: … , duration: … }]`. "`units` and `limit` can be either an integer or a CEL expression". Durations go up to `DAY = 3`, `WEEK`, `MONTH`, `YEAR` ([proto](https://github.com/hatchet-dev/hatchet/blob/main/api-contracts/v1/workflows.proto)). "Hatchet re-queues the step run until the rate limit is no longer exceeded". v0.114.2 adds "a rate limit key can be paused" ([changelog](https://docs.hatchet.run/reference/changelog/platform)). [INFERENCE] A run held past the "Scheduling Timeouts (Default 5m)" gets cancelled, so raise the timeout or keep the authoritative cap in our DB | No time-window rate limits; concurrency only ("useful if you need to control access to … an API that has rate limits"). Unverified: any rate-limit primitive. Tried the concurrency, limits and llms.txt pages |
| Retries | `retries: n` with `backoff: { factor, maxSeconds }`. Throw `NonRetryable` to skip retries; `RetryAfterError` (v0.114.2) picks the next retry time. Retries are not billed | `retry: { maxAttempts, factor, minTimeoutInMs, … }`, configurable per task or in config |
| Timeouts, max duration | "Scheduling Timeouts (Default 5m)", "Execution Timeouts (Default 60s)". `ctx.refreshTimeout` is "additive". No maximum stated | "Runs have no maximum duration". "The minimum maxDuration is 5 seconds". The limit counts CPU time, not waits |
| Durable sleep; does waiting cost? | `durableTask` with `ctx.sleepFor` and `sleepUntil`: "no resources are consumed". Eviction frees the slot. Non-durable tasks "hold slots throughout". [INFERENCE] Hatchet bills runs, not seconds, so waiting costs only our own worker's RAM | "A wait longer than 5 seconds does not count towards compute usage". The slot is freed "60 seconds into the wait" |
| Events, fan-out | `onEvents`: "run multiple independent tasks in response to a single event", plus per-scope filters (events). Webhook endpoints: 10 / 100. Events cost $5/M after 1M | No event bus. [Webhooks](https://trigger.dev/docs/webhooks/public-beta) are in "public beta" and "route each event to tasks". Fan-out uses `batchTrigger` |
| Idempotency | Two kinds: "TTL-based" (a sliding window) and "Status-based". The key is a CEL expression (idempotency) | `idempotencyKey`, `idempotencyKeyTTL`, scope `"run"` by default |
| Priority | `priority` 1–3; "By default, runs in Hatchet have a priority of 1 (low)". It "only affects multiple runs of a _single_ workflow" | "a time offset in seconds that determines the order of dequeuing" |
| Batch triggering | `run([...])`, `runMany`, `runManyNoWait` (bulk-run). Unverified: maximum batch size | `batchTrigger`, "maximum of 1,000 items with SDK 4.3.1+" |
| Cancel, replay | "cancel or replay task runs in bulk … in the Hatchet Dashboard or programmatically via the SDKs and the REST API" (bulk-retries-and-cancellations) | Replay is "a copy of a run with the same payload but against the latest version". Run handles can cancel |
| Dashboard, logs, OTel | Built-in dashboard and logs. `HatchetInstrumentor` (TS) sends spans to the engine's OTLP collector or to your own provider (opentelemetry). Retention is 1 or 7 days | "We use OpenTelemetry (OTEL) for our run logs", with a `telemetry.instrumentations` config. Retention per the earlier doc |
| TS SDK | `@hatchet-dev/typescript-sdk` 1.46.0 (2026-10-28). `/core` (fetch) is new since Oct 2026; serverless is 0.2.0 | `@trigger.dev/sdk` 4.8.3 (2026-10-30). The CLI does not support Bun (earlier doc) |
| Deploy flow | We build and run the worker image ourselves, e.g. `fly deploy`. "When a worker starts, it registers each of its tasks and workflows with Hatchet". Hatchet never receives our code or env vars | `trigger deploy` builds our code and hosts it; env vars must be uploaded to Trigger.dev |

### 4. Self-hosting Hatchet

**What the image is.** `hatchet-lite` is a "Single docker image with bundled engine and API (development, testing, or low-throughput production)" ([self-hosting](https://docs.hatchet.run/self-hosting)). It is "designed for development and low-volume use-cases" and serves the UI on 8888 and gRPC on 7077 ([lite](https://docs.hatchet.run/self-hosting/hatchet-lite)).

**RabbitMQ is optional.** Lite's default setup uses "Postgres as both your DB and message queue". The production compose says RabbitMQ "is optional" (`SERVER_MSGQUEUE_KIND=postgres`) ([compose](https://docs.hatchet.run/self-hosting/docker-compose)).

**Postgres.** The examples pin `postgres:15.6` (Unverified: a minimum version). Migrations "run `CREATE EXTENSION btree_gist`" ([external DB](https://docs.hatchet.run/self-hosting/kubernetes-external-database)). PostgreSQL 18 crashed under Hatchet ([#5101](https://github.com/hatchet-dev/hatchet/issues/5101): "PostgreSQL 17 and earlier don't have this bug"); the workaround PR [#5102](https://github.com/hatchet-dev/hatchet/pull/5102) was merged 2026-10-05 and ships in tags v0.110.5 and later (GitHub compare).

**CPU and RAM.** Unverified: the docs state no figures for lite. The only sizing note is for the database: "a reasonable database instance (4 CPU, 8GB RAM) … can handle hundreds of events and workflow runs per second" ([performance](https://docs.hatchet.run/self-hosting/improving-performance)). Compare Trigger.dev's compose: 3+ vCPU/6+ GB webapp plus 4+ vCPU/8+ GB worker.

**Database on the app's Postgres server: yes.** Lite: "If you have an existing Postgres instance already running, you can simply point `DATABASE_URL` to that instance"; the external-DB docs recommend `create database hatchet;` with its own owner role. PlanetScale: "Postgres branches can host multiple logical databases" ([changelog](https://planetscale.com/changelog/postgres-web-console-database-selector)), and `btree_gist` 1.8 needs no superuser on 18.6 ([extensions](https://planetscale.com/docs/postgres/extensions)). Engine defaults to plan for ([config](https://docs.hatchet.run/self-hosting/configuration-options)):
- "`DATABASE_MAX_CONNS` … `50`"; "`DATABASE_ENFORCE_UTC_TIMEZONE`, Panic on startup if the database instance timezone is not UTC, `true`"; PgBouncer works if "running with `pool_mode` set to `transaction`" (1.21+, [pgbouncer](https://docs.hatchet.run/self-hosting/using-pgbouncer)).
- Tenant limits are off ("`SERVER_ENFORCE_LIMITS` … `false`"); data is kept "30 days" by default ([retention](https://docs.hatchet.run/self-hosting/data-retention)); "`SERVER_SECURITY_CHECK_ENABLED` … `true`" calls "`https://security.hatchet.run`", which our self-host docs should mention.

**Parity and license.** "100% open-source and MIT licensed" (pricing), and "Hatchet Cloud and self-hosted Hatchet share the same architecture". Exceptions: SSO "is only available on Hatchet Custom plans"; the serverless operator defaults to `false`; and the founder writes of "custom work on our cloud platform which we can't always merge promptly into our open source" ([blog](https://hatchet.run/blog/two-years-open-source)). [INFERENCE] Don't put Hatchet's database on the 512 MB PS-5: the earlier doc records `max_connections` 70 there, against Hatchet's 50-connection default. Self-hosters can share the compose Postgres in a separate `hatchet` database.

### 5. Terms and data

**Terms.** The [terms](https://hatchet.run/policies/terms) ("Last updated: July 17, 2025") incorporate "Cloud Service Agreement Standard Terms Version 2.1". No separate AUP exists that I could find: `/policies`, `/policies/aup` and `/policies/acceptable-use` all return 404, and the [privacy policy](https://hatchet.run/policies/privacy) contains no "spam" or "unsolicited". Relevant [CSA 2.1](https://commonpaper.com/standards/cloud-service-agreement/2.1/) clauses:

- **2.1(viii):** Customer will not "use the Product with any High Risk Activities or with any activity prohibited by Applicable Laws".
- **2.2 Suspension:** for a breach of 2.1 or use "in a way that materially and negatively impacts the Product or others", Hatchet "may temporarily suspend … with or without notice".
- **1.6 Machine Learning:** "Usage Data and Customer Content may be used to develop, train, or enhance artificial intelligence or machine learning models", but "must be aggregated" and de-identified first.
- **Deletion:** "Upon Customer's request, Provider will delete Customer Content within 60 days."

**DPA and sub-processors.** The DPA is "available to customers upon request" from legal@ ([DPA](https://hatchet.run/policies/dpa)). [Sub-processors](https://hatchet.run/policies/subprocessors) ("November 2, 2026"): AWS, Ubicloud and ClickHouse in all four regions; GCP for "secret storage (credentials/tokens)"; Fly.io; Vercel; Cloudflare; PostHog; Postmark; Stripe; Autumn; Slack; Pylon.

**Regions.** The "Control Plane is deployed in **aws-us-west-2**". Data planes are live in us-west-2, us-east-1, "aws-eu-west-1, Ireland" and Sydney ([regions](https://docs.hatchet.run/v1/region-availability)). Tenant region selection launched on Jul 27 2026 ([announcement](https://hatchet.run/announcement/enterprise-readiness)).

**SOC 2.** The terms say: "Provider will maintain annually updated reports or annual certifications of compliance with the following: Penetration Testing and SOC2 Type II". The docs say: "SOC 2 Type II, HIPAA, and GDPR compliant" ([security](https://docs.hatchet.run/v1/security)). Unverified: the report date; trust.hatchet.run failed with a TLS certificate error.

**Retention.** Payloads count as active storage "held for 24 hours". History is kept 1 or 7 days. The privacy policy, however, says "Workflow execution logs: Retained for up to 90 days for debugging and optimization purposes".

**Security incidents.** I found no breach disclosure. The 2026 [advisories](https://github.com/hatchet-dev/hatchet/security/advisories) include cross-tenant bugs: GHSA-55gc (May, "Cross-tenant information disclosure"), GHSA-g26x and GHSA-8x7x (Jun), GHSA-9q4h and GHSA-992g (Sep). The status page shows one "Increased latency" incident in the last 30 days (Oct 30).

**Trigger.dev, briefly.** 9.2.8(e) bans preparing "unsolicited … advertising" (earlier doc). Nov 1: "The attacker gained unauthorized access to environment variables for a subset of organizations" ([blog](https://trigger.dev/blog/security-incident-nov-2026)). Regions: "`us-east-1`", "`us-west-2`" and `eu-central-1` ([changelog](https://trigger.dev/changelog/us-west-2), [launch week](https://trigger.dev/launchweek/2/4x-concurrency-static-ips-aws)). "SOC 2 Type II compliant … Our latest report is available upon request for our Enterprise customers" ([security](https://trigger.dev/security)). [Sub-processors](https://trigger.dev/legal/subprocessors) (Oct 13 2026) include Anthropic, OpenAI, PlanetScale and DigitalOcean.

### 6. Company and ecosystem health

GitHub figures come from the GitHub API on 2026-11-04.

| | Hatchet | Trigger.dev |
|---|---|---|
| YC batch, funding | "YC Winter 2024 batch" ([blog](https://hatchet.run/blog/two-years-open-source)). Unverified: funding. No primary source; tried the [YC page](https://www.ycombinator.com/companies/hatchet-run) and the blog | Winter 2023 ([YC](https://www.ycombinator.com/companies/trigger-dev)). "$3M seed round" ([2023](https://trigger.dev/blog/3m-dollar-seed-round)). "$16M Series A led by Standard Capital" (Dec 17 2025, [blog](https://trigger.dev/blog/series-a)) |
| Team | "7 employees based in New York City" (YC) | "17 employees based in London" (YC) |
| Stars, license | 8,223, MIT | 16,710, Apache-2.0 |
| 2026 releases | 366 GitHub releases: engine plus Python, TS, Ruby and serverless tags; 54–79 a month Jan–May, 10–19 a month Jun–Oct. Engine v0.114.2 (Oct 26) | 129 releases, including Helm. Latest v4.8.3 (Oct 30) |
| Open issues / PRs | 66 / 82 | 197 / 63 |
| Pricing and longevity statements | "Yes, we will make less money in the short term" (PAYG announcement). "2026 Goal #2: maintain the 100% MIT license". "We grew revenue on our cloud platform by 9×" (blog) | "hundreds of millions of agents each month by over 30,000 developers" (Series A). Pricing and termination terms are in the earlier doc |

### 7. Recommendation [INFERENCE]

**Pick Hatchet Cloud, with workers on Fly.**
- **Spam risk:** law-only terms, against Trigger.dev's 9.2.8(e).
- **Secrets:** Hatchet never holds our env vars. Mailbox tokens and the KEK stay on our Fly worker or on Vercel (the earlier doc's option (a)), so the Nov 1 leak class does not apply.
- **Sending:** native primitives cover it: a per-mailbox `GROUP_ROUND_ROBIN` with `maxRuns: 1`, a dynamic daily rate limit whose `limit` is the mailbox's CEL value, and `schedule()` at a random time inside the window.
- **Self-host:** compose gains one `hatchet-lite` service that reuses the compose Postgres (separate `hatchet` database). That replaces a Trigger.dev cloud account, or Trigger.dev's ≥7 vCPU / 14 GB self-host.
- **Cost and speed:** about $0 platform cost before revenue (table below). Speed to revenue is about even: both need `apps/jobs`; Hatchet adds a Fly app and Dockerfile but drops env uploads and the Bun-CLI issue. TanStack Start triggers runs through `HatchetCore` (`/core`).

**Caveats.** Keep the 30/day cap authoritative in Postgres and treat Hatchet's rate limit as a backstop, because a run held by a daily limit hits the 5-minute scheduling timeout. Pass IDs only in payloads: CSA 1.6 allows aggregated ML use of Customer Content, and the unrestricted Vercel token could register a rogue worker and receive payloads. Create one scheduled run per play per day, since a cron per play would exceed 10 or 1,000. Add a card before Beta, which passes the no-card "2,000/day". Skip serverless endpoints until they are announced. Supersede ADRs 0001 and 0007.

**Monthly cost.** Assumed MVP load per day: 150 sends × 3 s; 3 plays × 300 s (1 parent + 10 child runs on Hatchet); 50 reply sorts × 10 s; 20 Kyla runs × 180 s; 50 calendar pushes × 5 s; 24 hourly crons × 5 s. Each month adds 200 CSV chunk runs × 30 s. Beta is 10× MVP. Trigger.dev rates are from the earlier doc ($0.0000338/s and $0.000025/run, small-1x). LLM tokens are excluded.

| Load | Hatchet runs/mo | Hatchet bill | Fly workers | Hatchet total | Trigger.dev usage | Trigger.dev bill |
|---|---|---|---|---|---|---|
| MVP | 4,500 + 990 + 1,500 + 600 + 1,500 + 720 + 200 = 10,010 (≈334/day, under 2,000/day) | $0 | 1 × $3.69 | **$3.69** | 180,600 s × $0.0000338 = $6.10, plus 9,110 runs × $0.000025 = $0.23, total $6.33. That exceeds Free's $5 | Hobby: **$10** (its $10 credits cover $6.33) |
| Beta | 100,100 (≈3,337/day, so add a card; under 1M/mo) | $0 | 2 × $3.69 = $7.38 | **$7.38** | 1,806,000 s × $0.0000338 = $61.04, plus 91,100 × $0.000025 = $2.28, total $63.32 | Hobby: $10 base, and "compute past your included credits is billed" ([pricing](https://trigger.dev/pricing)), so **≈ $63.32** |

Payload storage on Hatchet (≈3.3k runs/day × 2 KB × 2 ≈ 13 MB/day) and logs both stay inside the 500 MB tiers. Events (≈100/day at Beta) also stay free.

### Unverified
- **Hatchet Cloud:** API rate limits, managed-compute status and price, the maximum scheduled-run horizon, cron timezone support, the maximum bulk size, and worker memory. URLs tried are cited in the sections above.
- **Self-hosting:** lite CPU and RAM, the minimum Postgres version, and the SOC 2 report date (trust.hatchet.run had a TLS error).
- **Company:** Hatchet's funding amount. Only aggregator sites list it.
- **Trigger.dev:** any rate-limit primitive (tried [concurrency](https://trigger.dev/docs/queue-concurrency), [limits](https://trigger.dev/docs/limits) and [llms.txt](https://trigger.dev/docs/llms.txt)).
