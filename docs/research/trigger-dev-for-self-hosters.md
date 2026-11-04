## Answers (2026-11-04)

Sources fetched 2026-11-04: [pricing](https://trigger.dev/pricing), [limits](https://trigger.dev/docs/limits), [scheduled tasks](https://trigger.dev/docs/tasks/scheduled), [terms](https://trigger.dev/legal), [API keys](https://trigger.dev/docs/apikeys), [deploy CLI](https://trigger.dev/docs/cli-deploy-commands), [env vars](https://trigger.dev/docs/deploy-environment-variables), [GitHub integration](https://trigger.dev/docs/github-integration), [self-hosting overview](https://trigger.dev/docs/self-hosting/overview), [Docker](https://trigger.dev/docs/self-hosting/docker), [Kubernetes](https://trigger.dev/docs/self-hosting/kubernetes), [billing limits](https://trigger.dev/docs/billing-limits), CLI source [`deploy.ts`](https://github.com/triggerdotdev/trigger.dev/blob/main/packages/cli-v3/src/commands/deploy.ts).

### 1. Plan limits (Free vs Hobby)

| Limit | Free ($0) | Hobby ($10/mo) | Source |
|---|---|---|---|
| Included usage | "$5 / month free credits" | "$10 / month credits included" | pricing |
| Concurrency (prod) | "20 concurrent runs" | "50 concurrent runs" | pricing |
| Concurrency per env (Prod/Staging/Preview/Dev) | 20 / 10 / 10 / 25 | 50 / 25 / 25 / 25 | limits |
| Schedules | "10 per project" | "100 per project" | limits (pricing: "10 schedules" / "100 schedules") |
| Log retention | "1 day" | "7 days" | limits + pricing ("1 day log retention") |
| Query lookback | "1 day" | "7 days" | limits |
| Team members | "5 team members" | "5 team members" | limits |
| Projects | "10 per organization" (all tiers) | same | limits |
| Environments | "Dev and Prod environments" | "Dev, Preview and Prod environments" | pricing |
| Preview branches | limits: "Not available"; pricing lists "Preview branches" | "5 preview branches" | limits vs pricing (conflict) |
| Realtime connections | "10 concurrent connections" | limits: "50 concurrent connections"; pricing: "150 concurrent Realtime connections" | conflict |
| Alert destinations | "1 alert destination" | "3 alert destinations" | limits |
| Queued runs per queue (Staging/Prod) | "10,000" | "250,000" | limits |
| Batch trigger bucket | "1,200 runs", refill "100 runs every 10 sec" | "5,000 runs", "500 runs every 5 sec" | limits |
| Batch processing concurrency | "5 concurrent batches" | "10 concurrent batches" | limits |
| API key presets | "On the Free and Hobby plans only the **No restrictions** preset is available." | same | API keys |
| Static IPs | none | "Static IP addresses are also available on the Regions page for paid plans." | [triggering](https://trigger.dev/docs/triggering) |

All plans:
- API rate limit: "1,500 requests per minute". The docs add: "You can request a higher rate limit from us if you're on a paid plan" (limits).
- Batch size: "A single batch can have a maximum of 1,000 items with SDK 4.3.1+. Prior versions are limited to 500 items." (limits)
- Payloads: "Single trigger payload | Must not exceed 3MB"; "Task outputs | Must not exceed 10MB". (limits)
- Run TTL: "all runs have an enforced maximum TTL of 14 days". This applies to queued time. It does not apply to `delay`: "There is no maximum on `delay`." (limits)
- Concurrency counting: "Concurrency limits in Trigger.dev only apply when code is executing." (pricing FAQ)

**Important Free-plan cron rule** ([scheduled](https://trigger.dev/docs/tasks/scheduled)): "Schedules created while an organization is on a free plan run no more than once per hour and use a minimum 60-minute window." A cron that fires more often "is rejected with an actionable error". Omitted or `"0m"` windows "are treated as the 60-minute minimum". Schedules created while on a paid plan "are **grandfathered**".

[INFERENCE] Two design consequences:
- Sequence dispatch on Free can't use a sub-hourly cron tick. It should trigger one run per email with `delay`, or use `wait.until`.
- Each daily find loop may start at any point up to 60 minutes after its cron time. With one declarative cron per play-type task, openlangen uses about 3 of the 10 schedules. Per-workspace imperative schedules would exhaust 10 quickly.

When credits run out (pricing FAQ): "Once those credits are used, you'll need to upgrade to keep running tasks." Billing limits "are available to all Trigger.dev Cloud organizations" ([billing limits](https://trigger.dev/docs/billing-limits)).

### 2. Terms: production and commercial use on Free

Nothing in the [Terms of Service](https://trigger.dev/legal) ("Last updated: June 29, 2026") limits the Free plan to non-commercial or non-production use. I found no such clause; the only plan-specific wording is in the clauses below. The pricing page lists "Dev and Prod environments" for Free. Clauses that matter for a company running openlangen:

- **Spam clause, the material risk for a cold-outbound product.** Under 9.2.8(e), the customer "must not use the Trigger.dev Service ... to transmit, send, prepare for transmission or prepare for sending any unsolicited or unauthorised advertising or promotional material or any other form of similar solicitation ('spam')". Under 9.3, breach "may result in ... immediate, temporary or permanent withdrawal of any rights to use the Trigger.dev Service". [INFERENCE] Tasks that send cold sequence emails arguably "prepare for sending" unsolicited solicitation. That would affect our own hosted edition too. The clause is not specific to Free. Main may want to ask Trigger.dev for written clarification.
- **No uptime or support commitment on Free.** 15.1: "Where the Customer has paid ... uptime rate of 99%". 15.4: "Support for Customers using the Trigger.dev Service for free will be provided entirely at Trigger.dev's option and discretion."
- **Liability cap.** 18.3: liability is limited to fees paid in the prior 6 months "or, where no Service Fees are payable (e.g. if the Customer is using a free of charge Trigger.dev Service Plan), £1."
- **Termination and changes.** 16.3 allows termination on "not less than 30 days' notice". 5.8: "the Trigger.dev Service may change from time to time and no warranty ... in relation to the continuity of any functionality".
- **Data.** 10.3: "The Customer shall maintain a backup of Customer Data". 12.2: Trigger.dev acts as processor under the [DPA](https://trigger.dev/legal/dpa). 6.1: "the Trigger.dev Service will receive any associated data that the User passes through to Trigger.dev's API". Prospect PII in payloads therefore goes to a UK processor, and its logs are kept for 1 day on Free.
- **API abuse.** 8.2: "abuse or excessively frequent requests ... may result in the temporary or permanent suspension".
- **Governing law.** 28.1: England and Wales. The 3.6 age rule is "All Users ... must be over the age of 18."

### 3. Deploying openlangen's `apps/jobs` to the self-hoster's own project

Note: `apps/jobs/` does not exist in the repo yet, so this answer is based on the docs only.

**Option A: CLI deploy (recommended default) [INFERENCE].**
- Command: `npx trigger.dev@latest deploy --env prod` ([deploy CLI](https://trigger.dev/docs/cli-deploy-commands)).
- Project ref: `--project-ref | -p` is "Required if there is no config file". In the CLI source, both the flag and the env var override the config file's `project`: `overrides: { project: options.projectRef ?? envVars.TRIGGER_PROJECT_REF }` ([deploy.ts](https://github.com/triggerdotdev/trigger.dev/blob/main/packages/cli-v3/src/commands/deploy.ts)). So `trigger.config.ts` can ship with our ref, and self-hosters set `TRIGGER_PROJECT_REF`. `TRIGGER_PROJECT_REF` appears in source only; I did not find it in the docs.
- Auth without login: "Set a key in `TRIGGER_ACCESS_TOKEN` to authenticate `trigger deploy` without logging in." Also: "The deploy CLI reads environment API keys from `TRIGGER_ACCESS_TOKEN`, not `TRIGGER_SECRET_KEY`." ([API keys](https://trigger.dev/docs/apikeys))
- Version check: "This will fail in CI if any version mismatches are detected."

**Env vars for the tasks.** The docs say: "any environment variables you use in your tasks need to accessible to us" ([env vars](https://trigger.dev/docs/deploy-environment-variables)). Ways to set them:
- the dashboard bulk paste ("Paste the contents directly into the editor");
- `envvars.upload()`, "useful for one-time bulk imports";
- the `syncEnvVars` build extension, which "automatically syncs variables during every deploy" and can be turned off with `--skip-sync-env-vars`.

Payloads must not carry secrets: "Never pass secrets in the task payload, as payloads are logged and visible in the dashboard."

**Option B: GitHub integration.** "Every push to a tracked branch creates a deployment". For config: "If your repository contains more than one config file, set the path of the one to use", e.g. `apps/jobs/trigger.config.ts` ([GitHub integration](https://trigger.dev/docs/github-integration)). [INFERENCE] This requires the self-hoster to fork the repo and install the Trigger.dev GitHub app on the fork. It suits people who track upstream via fork syncs. Pinning releases: set `TRIGGER_EXTERNAL_DEPLOYMENT_ID` in the app, or pass `--external-id` on the CLI.

**What the docker-compose web app needs.**
- `TRIGGER_SECRET_KEY="tr_prod_sk_…"`. The docs say: "Set `TRIGGER_SECRET_KEY` in your backend environment. The SDK reads it automatically" (API keys). On Free this key is necessarily "No restrictions", meaning "Full access to the environment".
- `TRIGGER_API_URL` only if they self-host Trigger.dev: "The default API URL is `https://api.trigger.dev`."
- [INFERENCE] Tasks run on Trigger.dev Cloud, so the compose Postgres must be reachable from the public internet with TLS. Free has no static egress IPs, so IP allowlisting is impossible. Private networking "is a Pro and Enterprise feature" ([private networking](https://trigger.dev/docs/private-networking/overview)). If tasks write back through the web app instead of the DB, the app needs a public URL. Our self-host docs must state this.

### 4. Self-hosting Trigger.dev v4

Self-hosting is officially documented for v4, with Docker Compose and Helm guides. It comes without vendor support:
- The [overview](https://trigger.dev/docs/self-hosting/overview) says: "You can self-host Trigger.dev on your own infrastructure."
- It also says: "Because we don't manage self-hosted instances, we cannot guarantee how Trigger.dev will perform on your infrastructure. You assume all responsibility and risk".
- In the feature table, "Dedicated support" is ❌ for self-hosted and "Community support" is ✅. Also ❌ for self-hosted: "Warm starts", "Auto-scaling", "Checkpoints".
- The terms (7.2) add: "Trigger.dev does not guarantee that the Trigger.dev Service will be compatible with the Environment."
- Version warning: "**v3 is end of life.** ... 4.5.1 and later reject v3 triggers".

Requirements, from [Docker](https://trigger.dev/docs/self-hosting/docker):
- "Docker 20.10.0+", "Docker Compose 2.20.0+".
- Webapp: "3+ vCPU", "6+ GB RAM". Worker: "4+ vCPU", "8+ GB RAM".
- Sizing example: "20 concurrency x `small-1x` ... = 10 vCPU and 10 GB RAM".
- Warning: "This guide alone is unlikely to result in a production-ready deployment."
- Also "No checkpoint support". The compose setup ships its own registry and object storage.

From [Kubernetes](https://trigger.dev/docs/self-hosting/kubernetes): "Helm 3.8+", "6+ vCPU total", "12+ GB RAM total", "Persistent volume support". Production needs "external Postgres, Redis, ClickHouse, and object storage". Chart `--version "^4.5.0"`.

[INFERENCE] Suggested wording for our docs: "Trigger.dev publishes self-hosting guides for v4, but self-hosted instances get community support only and lack checkpoints and auto-scaling. They also need about 7+ vCPU and 14+ GB RAM beyond openlangen's own stack. openlangen does not support self-hosted Trigger.dev at first; use a Trigger.dev Cloud project."

### 5. Does a small team fit in $5? [INFERENCE]

Prices are from the [pricing page](https://trigger.dev/pricing): small-1x (default) "$0.0000338" per second, micro "$0.0000169" per second, and per run "$0.000025". Network and LLM waits count as compute; only waits over 5 s or subtask waits are checkpointed ("if the wait is longer than 5 seconds we checkpoint and it does not count towards compute usage"). The estimate assumes 30 days, small-1x, and no retries.

| Workload | Runs/mo | Exec s/mo | $/mo |
|---|---|---|---|
| Find loops: 3 plays × 1/day × 300 s | 90 | 27,000 | 0.92 |
| Reply classification: 50/day × 10 s (LLM call) | 1,500 | 15,000 | 0.55 |
| Sequence sends: 150/day × 3 s | 4,500 | 13,500 | 0.57 |
| Hourly housekeeping cron: 24/day × 5 s | 720 | 3,600 | 0.14 |
| **Total** | 6,810 | 59,100 | **≈ $2.17** |

[INFERENCE] The estimate fits with about 2.3× headroom. Per-run fees total only about $0.17, so execution seconds drive the cost, and find-loop length is the swing factor. At about 1,230 s (20 min) per find loop the total reaches $5; a 30-minute loop costs $5.48 on its own. Ways to stay under:
- break find loops into short child runs with `triggerAndWait`, since parents are checkpointed while waiting;
- use `micro` for sends, which halves their compute cost;
- set a billing limit.

LLM and provider charges (Composio, model tokens) are billed separately, outside Trigger.dev's $5.

### Unverified
- Hobby realtime limit: the limits page says "50", the pricing page says "150". I could not determine which is current. Tried https://trigger.dev/docs/limits and https://trigger.dev/pricing.
- Free preview branches: the limits page says "Not available", the pricing page lists "Preview branches". Same two URLs.
- `TRIGGER_PROJECT_REF`: confirmed in CLI source only, not in the docs. Tried https://trigger.dev/docs/cli-deploy-commands.
- Whether Trigger.dev treats cold B2B outbound as "spam" under clause 9.2.8(e): not stated. Tried https://trigger.dev/legal and https://trigger.dev/legal/acceptable-use (404).
