## Answers (2026-11-04)

This builds on [trigger-dev-for-self-hosters.md](trigger-dev-for-self-hosters.md) (Trigger.dev limits, the 9.2.8(e)/9.3 wording, cloud deploys, self-hosted Trigger.dev sizing) and [ADR 0001](../adr/0001-kyla-runs-on-tanstack-ai-and-hatchet.md); neither is repeated here. All pages were fetched 2026-11-04. `Unverified:` means I could not confirm something, and `[INFERENCE]` marks my own reasoning.

### 1. Precedents: what outbound vendors run on

| Vendor | Platforms it names (verbatim) | Source |
|---|---|---|
| Instantly | "Amazon Web Services • Cloud provider … Cloud hosting and infrastructure services"; "Render • Cloud provider … Application hosting services"; "Hetzner Online GmbH … Server hosting"; "Vercel • Engineering … Application hosting and content delivery services"; "PlanetScale, Inc. … Managed database services". No job engine. | [trust.instantly.ai/subprocessors](https://trust.instantly.ai/subprocessors) |
| Smartlead | "Amazon Web Services … Baseline infrastructure for hosting, processing and storage"; Cloudflare; "Redis Cloud"; "Dragonfly Cloud". No job engine. | [help center](https://helpcenter.smartlead.ai/en/articles/137-smartlead-sub-processors) |
| lemlist | "OVH \| Data hosting \| France". In the table "For users of Lead Finder": "Vercel \| Data hosting \| EU", **"Inngest \| Data Automation \| USA \| DPA"**, "Neon \| Database \| EU". | DPA v1.4.2 ([docdro.id/RHyJAgZ](https://docdro.id/RHyJAgZ)), linked from [lemlist.com/legal/dpa](https://www.lemlist.com/legal/dpa) |
| Apollo | "Google Cloud … Secure cloud hosting of production systems"; AWS; Azure; "Astronomer … Internal analytics and orchestration platform" (managed Airflow). A job post says "Cloudflare Workers and Durable Objects for the Builder Studio runtime". | [trust.apollo.io](https://trust.apollo.io/subprocessors), [job](https://job-boards.greenhouse.io/apolloio/jobs/6226635004) |
| Outreach | "Amazon Web Services \| Infrastructure and primary hosting provider for Outreach Engage…"; Azure; GCP; Tray.ai. No job engine. | [outreach.io/sub-processors](https://www.outreach.io/sub-processors) |
| Salesloft | AWS; Google Cloud; Azure (AI); "Confluent Cloud Kafka … Stream processing". | [registry](https://www.salesloft.com/legal/clari-subprocessors) |
| Reply.io | "We use Microsoft Azure Cloud to host, store, process…"; also "The full list of sub-processors is provided upon request". | [DPA](https://reply.io/data-processing-agreement) |
| Woodpecker | "OVH Hosting … Server provider, CDN provider". No job engine. | [processors list](https://woodpecker.co/processors-list/) |
| Clay | AWS, "Planetscale", "Smartlead … Email sequencer". A job post lists "Aurora (Postgres), Elasticache (Redis) … ECS (Fargate), Lambda". | [trust.clay.com](https://trust.clay.com/subprocessors), [job](https://jobs.ashbyhq.com/claylabs/9aeacdb4-2364-40b8-935e-c561af931b5a) |
| Origami | "Vercel \| AI Gateway…"; "Supabase \| Database, storage…"; "Render \| Application hosting, cache, and queues"; Cloudflare. | [origami.chat/dpa](https://origami.chat/dpa) Annex 3 |
| Artisan | The public page shows only "Hosting: Major Cloud Provider". Artisan's logo is on [inngest.com/customers](https://www.inngest.com/customers). | Unverified: the list is gated at [trust.artisan.co/subprocessors](https://trust.artisan.co/subprocessors) |
| 11x | "AES-256 at rest in AWS RDS". | [docs FAQ](https://docs.11x.ai/help-center/faq/data-and-privacy). Unverified: job engine (tried [trust.11x.ai/subprocessors](https://trust.11x.ai/subprocessors), Ashby/Greenhouse `11x`, all 404 or gated) |
| Amplemarket | "Google Cloud Platform: Used to host and manage the cloud infrastructure"; **"Temporal: Used for workflow orchestration to manage and execute background processes reliably."**; Nylas for "GMail/Outlook/IMAP mailbox access". | [trust.amplemarket.com](https://trust.amplemarket.com/subprocessors) |
| Unify | "Amazon Web Services: Primary cloud hosting platform"; **"Temporal Cloud: … coordinates the execution of different services and processes on the backend"**; "Vercel: Used to host our web application frontend". A job post lists "TypeScript, Prisma, Temporal, PostgreSQL". | [trust.unifygtm.com](https://trust.unifygtm.com/subprocessors), [job](https://jobs.ashbyhq.com/unify/7e5a6120-df44-4846-9277-7e8f01d7f3e0) |

What the job platforms' own customer pages show:
- **Trigger.dev.** None of its 14 [customer stories](https://trigger.dev/blog?types=customer-story) or homepage logos is an outbound company. Its own docs do market sequences: "Build marketing workflows from email drip sequences…" and "Perfect for drip campaigns and scheduled follow-ups" ([marketing use case](https://trigger.dev/docs/guides/use-cases/marketing)).
- **Inngest.** The [Aomni story](https://www.inngest.com/customers/aomni) is "Productionizing AI-driven sales flows using serverless LLMs". Artisan's logo is on the customers page. Inngest's docs include an [email sequence](https://www.inngest.com/docs/examples/email-sequence) example built on user behaviour.
- **Temporal.** [Nooks](https://temporal.io/resources/case-studies/nooks) "automates repetitive tasks like account research and cold outreach". Separately, [Attentive](https://temporal.io/resources/case-studies/attentive-migrates-temporal-cloud-infra-cost-savings) (martech) runs on Temporal Cloud.
- **Hatchet.** Its [customers](https://hatchet.run/customers) include no outbound company.
- Unverified: none of the 14 vendors names Trigger.dev anywhere I could reach. I also could not find job posts for Outreach (Greenhouse 404), Smartlead or Instantly.

[INFERENCE] Most vendors use the major clouds (AWS, GCP, Azure, OVH, Hetzner) and run their own queues. Where a hosted job platform is named, it is Temporal (Amplemarket, Unify, Nooks) or Inngest (lemlist, Aomni, and Artisan's logo). Both of those platforms have spam clauses (§2), and these customers use them in the open.

### 2. Spam clauses

Reference point: Trigger.dev bans "unsolicited" advertising with no volume qualifier, and is the only provider here whose wording includes "prepare for sending".

| Provider | Clause (verbatim) | Enforcement / notice |
|---|---|---|
| Inngest ([terms](https://www.inngest.com/terms), "Latest update: June 09, 2026") | "using this Application or the technical infrastructure in an abusive, excessive or otherwise inappropriate way (for example: for spamming purposes)". Also bars "registering or using this Application in order to promote, sell or advertise products or services of any kind in any way" (website boilerplate; read literally it is very broad). | Measures "whenever Users are suspected to be in violation". No notice promised. |
| Upstash ([terms PDF](https://upstash.com/trust/terms.pdf), "April, 2025") | C.3: "relay any other form of unsolicited advertising or solicitation through our servers". C.8: "You shall not send unsolicited messages or use the Services to send unsolicited messages (also known as junk mail or SPAM)." | I.3: suspension "with or without cause, with or without notice, effective immediately". |
| Vercel ([AUP](https://vercel.com/legal/acceptable-use-policy), "April 21, 2026") | "Send or create unsolicited mass messages ("spam")". Unverified: any Workflow- or Queues-specific terms; the [service terms](https://vercel.com/legal/service-terms) have none. | "restrict, suspend, or terminate your access to Services immediately upon notice to you". |
| Temporal Cloud ([AUP](https://temporal.io/aup), "December 5, 2024") | "may not use our Services related to: A. Generating, distributing, publishing or facilitating unsolicited mass email, promotions, advertisements or other solicitations". | "suspended or terminated with or without notice", "in Temporal's sole discretion". |
| Hatchet Cloud ([terms](https://hatchet.run/policies/terms), "July 17, 2025") | No spam clause. It uses the [Common Paper CSA 2.1](https://commonpaper.com/standards/cloud-service-agreement/2.1/); the nearest restriction is "(viii) … any activity prohibited by Applicable Laws". | "with or without notice. However, Provider will try to inform Customer … when practical." |
| Restate Cloud ([T&C](https://restate.dev/terms-and-conditions), undated) | No spam, unsolicited or advertising wording. "4. Fees: The use of Restate Cloud is free of charge." | "3.1. The parties may terminate the business relationship at any time." |
| DBOS Cloud ([ToS](https://dbos.dev/terms-of-service), "04 October 2024") | "collecting usernames and/or email addresses … for the purpose of sending unsolicited email". Website boilerplate. Cloud is now sales-only ([docs](https://docs.dbos.dev/production/dbos-cloud/deploying-to-cloud)), so a negotiated contract would govern. | "WITHOUT NOTICE OR LIABILITY, DENY ACCESS … FOR ANY REASON OR FOR NO REASON". |
| Cloudflare ([Self-Serve Agreement](https://www.cloudflare.com/terms/) §2.7, "September 12, 2025") | "(d) facilitate phishing, spamming, or other technical abuse". The [Developer Platform terms](https://www.cloudflare.com/service-specific-terms-developer-platform/) add no spam clause. | §8: "with or without notice for any reason or no reason at all". |
| Render ([AUP](https://render.com/acceptable-use), "August 22, 2025") | "Transmit spam, chain letters, unsolicited bulk email, or other forms of unsolicited messages or advertising." | "warn you, take down your User Content, or suspend or terminate your account". |
| Railway ([AUP](https://railway.com/legal/acceptable-use), undated) | "to send unsolicited bulk messages through any communication channel, including email and SMS". Also: "If you are unsure whether your use case is allowed, ask us before deploying." | "remove or disable access". Railway may weigh "your ability and willingness to comply". |
| Fly.io ([AUP](https://fly.io/legal/acceptable-use-policy/), undated) | "Spamming (sending, proxying, or serving spam content)" | "suspend or terminate your account, with or without notice". |
| AWS ([AUP](https://aws.amazon.com/aup/), "July 1, 2021") | "to distribute, publish, send, or facilitate the sending of unsolicited mass email or other messages, promotions, advertising, or solicitations (or "spam")". | "remove or disable access to any content or resource". |
| Google Cloud ([AUP](https://cloud.google.com/terms/aup), "October 12, 2026") | "generate, distribute, publish or facilitate unsolicited mass email, promotions, advertisements, or other solicitations ("spam")". | "suspension or termination, or both … pursuant to the Agreement". |
| Hetzner ([GTC](https://www.hetzner.com/legal/terms-and-conditions/) 8.3) | "The transmission of spam mail is prohibited. This includes in particular the sending of unauthorized, unsolicited advertising to third parties." The US terms define spam as mail sent "without first obtaining prior confirmed consent". | It may "immediately terminate any account which we believe … is transmitting or is otherwise connected with any spam". |

[INFERENCE] The clauses fall into four groups:
- **Any "unsolicited" mail**: Trigger.dev, Upstash, Render and Hetzner (Hetzner's US terms require "prior confirmed consent").
- **Only "mass" or "bulk" unsolicited mail**: Vercel, Temporal, Railway, AWS and GCP.
- **"Spam" left undefined**: Inngest, Fly and Cloudflare.
- **Law only**: Hatchet and Restate.

None of them mentions B2B cold email, or sending through a third party's API such as Gmail or Graph.

### 3. Fit

Unless a cell says otherwise, sources are each vendor's pricing and limits pages: [Inngest](https://www.inngest.com/docs/usage-limits/inngest), [QStash](https://upstash.com/docs/qstash/features/flowcontrol), [Vercel Workflow](https://vercel.com/docs/workflow/pricing), [Temporal](https://temporal.io/pricing), [Hatchet](https://docs.hatchet.run/v1/concurrency), [Restate](https://docs.restate.dev/concepts/services), [DBOS](https://docs.dbos.dev/typescript/tutorials/queue-tutorial), [Cloudflare](https://developers.cloudflare.com/workflows/reference/limits), [Render](https://render.com/docs/workflows-limits), [Railway](https://railway.com/pricing), [pg-boss](https://github.com/timgit/pg-boss/blob/master/docs/api/queues.md), [graphile-worker](https://worker.graphile.org/docs/sql-add-job) and [Fly](https://fly.io/docs/about/pricing/). For Vercel-hosted steps, the Vercel function cap is "Hobby: 300s … Pro … 800s maximum, and 1800s extended maximum Beta" ([limits](https://vercel.com/docs/functions/limitations)).

| Option | Free / first paid | Self-host: license, needs | TS SDK | Delayed run | Cron | Per-key concurrency | Retries | Long runs | From TanStack Start on Vercel |
|---|---|---|---|---|---|---|---|---|---|
| Inngest | "$0/mo … 50k executions · 5 concurrent steps"; Pro "Starting at $99/mo" | SSPL-1.0, later Apache-2.0. One binary plus Postgres and Redis | `inngest` | `step.sleepUntil`; sleep "Up to 1 year" | Yes. Unverified: Free cron cap | `concurrency: { limit, key }` | "four retries" by default, backoff with jitter | "Step timeout: Up to 2 hours, subject to the function host's shorter timeout", so the Vercel cap applies | Yes: `inngest.send()`, and functions are served from a route |
| Upstash QStash / Workflow | Free 1,000 messages or steps per day; "$1 per 100K" | Unverified (no OSS server found) | `@upstash/qstash`, `@upstash/workflow` | `notBefore`; max "7 days" Free, "1 year" PAYG | 10 / 1,000 schedules | Flow Control key with parallelism 1 | "3 times" by default, exponential | HTTP "15 minutes" Free, "2 hours" PAYG; Vercel cap applies | Yes (HTTPS) |
| Vercel Workflow / Queues | 50,000 events/mo included, then "$0.02 per 1K events" | Apache-2.0 SDK; "Postgres World is a self-hosted durable backend" ([worlds](https://workflow-sdk.dev/docs/configuration/worlds)) | `workflow` | `sleep`: "No limit". Queues delay up to 7 days | "No limit" | Unverified: none found. Queues limit per consumer group only | "up to 3 times" | Run "No limit"; each step is held to the Vercel cap | Native, with a [TanStack Start guide](https://workflow-sdk.dev/llms.txt) |
| Temporal Cloud | "$150 in free credits … expire after 90 days"; "First 5M \| $50" per million actions | MIT. Go services plus Postgres, MySQL or Cassandra | `@temporalio/*` | Start Delay; timers "several years" | Schedules | One open run per Workflow Id, e.g. `send:<mailbox>` | Default backoff 2.0, "Maximum Attempts = ∞" | No platform cap; runs in your own workers | Client yes [INFERENCE: gRPC from Node runtime]; worker must run elsewhere |
| Hatchet Cloud | "1M runs and 1M events free … Then $30 per million runs" | MIT. Postgres, optionally RabbitMQ | `@hatchet-dev/typescript-sdk` | Scheduled runs; Unverified: max horizon | 10 / 1,000 crons | CEL key with `GROUP_ROUND_ROBIN`, `max_runs=1` | `retries` with exponential backoff | Timeout "Default 60s", configurable; your own workers | Client yes [INFERENCE]; worker elsewhere |
| Restate Cloud | Free "100k actions"; Starter "$75 per month" | BUSL-1.1. One binary on local disk | `@restatedev/restate-sdk` | `?delay=`; Unverified: max | "doesn't have built-in cron" | Virtual Objects: "At most one handler … per object key" | Exponential, limited or unlimited | Timeouts configurable; handlers on Vercel get the Vercel cap | Yes (HTTP ingress) |
| DBOS | Transact library free; Pro "$99/month"; Cloud "Contact sales" | MIT library; Postgres only | `@dbos-inc/dbos-sdk` | `delaySeconds`; Unverified: max | `createSchedule` (crontab) | `partitionConcurrency: 1` with `queuePartitionKey` | Step `maxAttempts` default 3, `backoffRate` 2 | In-process; no platform cap | `DBOSClient.enqueue` (a DB write); set `useListenNotify: false` behind the pooler |
| Cloudflare Workers / Queues / Workflows | Free "100,000 per day"; Paid "minimum charge of $5 USD per month" | Only the `workerd` runtime is open (Apache-2.0); Queues and Workflows are not self-hostable [INFERENCE] | Workers runtime, not Node [INFERENCE] | `step.sleepUntil`, max "365 days"; Queues max "24 hours" | 5 / 250 triggers | One Durable Object per mailbox (single-threaded) | Workflows default `limit: 5`; Queues up to 100 | Step CPU "30 seconds (default) / configurable to 5 minutes"; wall clock "Unlimited" | Yes (HTTP) |
| Render | Hobby "$0/mo + compute"; worker "$7/month 512 MB"; cron "$1" per month minimum | PaaS; you bring the queue | `@renderinc/sdk` (Workflows) | Through a queue library; Unverified for Workflows | Yes; "stops an active run after 12 hours" | Through a queue library; Unverified for Workflows | Workflows retry automatically | Workers are always on; Workflows "up to 24 hours" | Through the queue (SQL) or the API |
| Railway | 30-day trial with $5, then "$1 per month"; Hobby "$5 minimum usage" | PaaS; you bring the queue | None | Through a queue library | Cron jobs; no more often than every 5 min | Through a queue library | Through a queue library | Long-running services [INFERENCE] | Through the queue (SQL) |
| **pg-boss worker on Fly** | Fly "shared-cpu-1x … 512MB RAM $3.69/month" | MIT; Postgres only | `pg-boss` | `startAfter` takes a `Date`; no max stated | `schedule()` (cron) | `key_strict_fifo`: "Holds back successors while a job with the same key is active"; `groupConcurrency` | `retryLimit` default 2, exponential with jitter | `expireInSeconds` default 15 min, max "86400 (24 hours)" | `boss.send` or SQL. LISTEN/NOTIFY is off by default ("Bool, default false"); it is "**not**" supported through transaction-mode PgBouncer ([constructor](https://github.com/timgit/pg-boss/blob/master/docs/api/constructor.md)) |
| **graphile-worker on Fly** | Same Fly price | MIT; Postgres only | `graphile-worker` | `run_at` | crontab, with backfill | `queue_name` runs one at a time, but "Avoid using high cardinality values" | `max_attempts` default 25, `exp(least(10, attempt))` | Unverified: cap (tried [FAQ](https://worker.graphile.org/docs/faq)) | `add_job` in SQL. LISTEN/NOTIFY is on by default; "pgbouncer might pose an issue if it's not done in "connection" mode" (FAQ) |

### 4. Enforcement

- **No public case found.** I found no public report of an infrastructure or job platform terminating a customer for B2B cold email sent through customers' own Gmail or Outlook mailboxes. Searches tried: web searches for cold-email suspensions on Vercel, Heroku, Render, DigitalOcean, Hetzner, Trigger.dev and Inngest; AWS re:Post abuse threads; and the [Render "no notice" HN thread](https://news.ycombinator.com/item?id=37107298). That thread turned out to be card-authorization anti-fraud, not content: "the authorization failed, leading to automatic suspension".
- **How the hyperscalers enforce.** AWS describes a complaint-driven process ([abuse FAQ](https://repost.aws/articles/ARDaJQbZSdSdKpFjrFMNmgzQ/abuse-reporting-faqs)): "The team notifies the implicated customer of the abuse report and works with them to restore compliance". Suspension comes only "In the rare case where a customer … is unable or unwilling to prevent" the abuse. Even then AWS "endeavors to take the least invasive suspension action possible by only disabling access to the specific AWS resource(s)".
- **The mailbox providers carry the same clause, and they see the mail.**
  - Workspace runs under the Cloud AUP ("facilitate unsolicited mass email", [use_policy](https://workspace.google.com/terms/use_policy/)).
  - Google's legacy [program policies](https://workspace.google.com/intl/en_uk/terms/standard_program_policies/) ("Updated as of 1st February 2007") ban "sending unsolicited emails to significant numbers of email addresses belonging to individuals and/or entities with whom you have no pre-existing relationship".
  - Microsoft's [Product Terms AUP](https://www.microsoft.com/licensing/terms/product/ForOnlineServices/all) bans use "to spam or distribute malware". Unless "an immediate suspension is required, Microsoft will provide reasonable notice".
- [INFERENCE] The message leaves Google's or Microsoft's IPs, so spam complaints and blocklistings land on the mailbox provider and on the sender's domain. The job platform sees only HTTPS calls to `googleapis.com` and `graph.microsoft.com`. A job host would learn of the sending only from:
  - a complaint naming its own hostnames, such as tracking or unsubscribe links on our Vercel domain;
  - inspecting payloads (Trigger.dev logs payloads, per the earlier doc);
  - its own marketing review.
- [INFERENCE] Temporal hosts Nooks's "cold outreach", Inngest is in lemlist's DPA, and Trigger.dev markets "drip campaigns". In practice, then, these clauses are applied to abuse and complaint volume, not to compliant low-volume B2B outreach. That is not a contractual guarantee, though: Trigger.dev 9.3, Temporal, Upstash and Fly all reserve suspension without notice.

### 5. Recommendation [INFERENCE]

- **No option removes the terms risk entirely.** Vercel's AUP covers the web app that schedules sends and hosts unsubscribe links. Fly's covers zero-cache. Google's and Microsoft's cover the mailboxes, and those providers actually observe the traffic. Moving jobs changes only one link in that chain. It is still worth it, for three reasons:
  - Trigger.dev's wording is the broadest in the set: no "mass" qualifier, and "prepare for sending", which reaches Kyla drafting emails, not just the send step.
  - A suspension there would stop *all* background work at once: sends, reply sorting, research and the find loop.
  - The self-host story needs fixing anyway.
- **Hosted job platforms with a weaker spam clause.**
  - Hatchet Cloud and Restate Cloud have law-only terms.
  - Restate is free, but its self-hosting is under BUSL-1.1, it has no cron, and steps hosted on Vercel are held to the Vercel cap.
  - Hatchet is MIT and fits well (per-key concurrency, its own long-running workers). But it adds an engine service, Postgres, and optionally RabbitMQ, both to our hosting and to every self-hoster's compose file.
  - Inngest, Upstash and Temporal reduce the risk little, if at all, and Inngest's self-hosted server is SSPL.
- **Recommended: a self-run pg-boss worker in `apps/jobs`.** It runs on one Fly machine for the hosted edition and as one more docker-compose service for self-hosters.
  - **Migration cost is about zero today.** `apps/jobs` does not exist and no package depends on `@trigger.dev/*` (repo grep, 2026-11-04). The ADR's decision to "remove the request time limit" still holds; only the host changes.
  - **Self-host gain.** No Trigger.dev account and no Trigger.dev keys. Self-hosters no longer need their Postgres reachable from Trigger.dev Cloud, as the earlier doc requires. The worker shares the compose Postgres.
  - **Terms gain.** No third-party job-platform clause. Fly's "Spamming (sending, proxying, or serving spam content)" and Vercel's "unsolicited mass messages" still apply, as they already do.
- **How the Trigger.dev features we rely on map to pg-boss:**
  - Node runtime: yes.
  - Delayed runs: `startAfter: Date`, at a random time inside the send window.
  - Per-key concurrency: a `key_strict_fifo` queue with `singletonKey = mailboxId`.
  - Cron: `schedule()`.
  - Retries: `retryLimit` with backoff.
  - Run duration: "no maximum" becomes ≤ 24 h per job (`expireInSeconds`). That is ample for agent runs of a few minutes.
- **What it costs us:**
  - **Lost Trigger.dev features:** run dashboard, checkpointed waits, realtime and autoscaling. With no checkpointed waits, multi-day sequences must be separate delayed jobs, not long waits. `getQueueStats` plus our own logs replace the dashboard.
  - **Hosting:** about $3.69–6.70/mo for Fly.
  - **Database connections:** the worker needs direct (session) Postgres connections. pg-boss's pool `max` defaults to 10 ("Int, defaults to 10"), against `max_connections` of 70 on a 512 MB PS-5. Set it to 3–5 and keep LISTEN/NOTIFY off.
  - **Zero:** keep the `pgboss` schema out of Zero's publication.
  - **Database load:** polling adds load to the primary.
- **Why pg-boss over the alternatives.** graphile-worker defaults to LISTEN/NOTIFY and warns against high-cardinality `queue_name`, and per-mailbox serial queues are exactly that. DBOS Transact (MIT, Postgres-only, `partitionConcurrency`) is the step-durable alternative if Kyla runs later need Trigger.dev-style checkpoints.
- **If we stay on Trigger.dev,** ask them for written clarification of 9.2.8(e), as the earlier doc suggests, before launch.

### Unverified
- Inngest's Free cron cap, Hatchet's and Restate's maximum delay, graphile-worker's job duration cap, per-key concurrency in Vercel Workflow, and Upstash self-hosting. URLs tried are in the table sources above.
- Whether pg-boss polling works through PlanetScale's transaction-mode PgBouncer. The pg-boss docs address only LISTEN; tried [constructor](https://github.com/timgit/pg-boss/blob/master/docs/api/constructor.md) and [database-backends](https://github.com/timgit/pg-boss/blob/master/docs/database-backends.md).
- The sub-processor lists of Artisan and 11x (gated; see §1).
