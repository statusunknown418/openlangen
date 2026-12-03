# treg.to as the managed-data backbone: terms, privacy, licence and provider terms

The question: can hosted openlangen run managed enrichment (ADR 0004) on treg.to's provider accounts and re-bill each workspace at cost?

Sources: treg's [Terms](https://treg.to/terms) (last updated 20 November 2026), [Privacy Policy](https://treg.to/privacy) (last updated 1 December 2026), [llms.txt](https://treg.to/llms.txt), [integration guide](https://treg.to/integrate.md), [skill](https://treg.to/skill.md), and its source and design docs at commit [`840ca37`](https://github.com/superdesigndev/treg/tree/840ca370534af232e74d3cb3add53ddf2d8f1c63) (2 December 2026). Provider terms are listed in §6.

## Answers (2026-12-02)

1. **Building treg into our product and billing workspaces for it is allowed.** The Terms call this a "platform customer", with no special agreement (§07, §11). treg adds no markup (§08), so credits at cost still work.
2. **ADR 0004's processor model doesn't fit treg as published.** treg offers no DPA, calls itself the controller, processes data in the US, and its code keeps pseudonymous lookup keys for its own analysis even for teams that opt out of the archive. The shared archive itself can be switched off.
3. **Most providers we would call through treg don't allow the onward chain under their public terms, and treg makes that our liability.** Of eight providers checked, only LeadMagic allows it outright. Hunter, ZeroBounce, People Data Labs, Prospeo and PredictLeads don't without separate written terms. TheirStack and Findymail depend on treg's own contract with them.
4. **There is no reliability commitment.** treg is in early access, with no uptime or support commitment. It can change or discontinue the service, and caps its liability at the greater of 12 months' fees or US$100.
5. **Self-hosting and the AGPL work if we only call the HTTP API.** We must not ship treg's registry in our compose file or copy its code into our repo.
6. **Before managed enrichment ships (MVP 5), we need from treg:** a DPA with SCCs that limits its use of our call records to running the service; written confirmation, per named endpoint, that its provider contracts cover our customers keeping results in their CRM; and notice and refund terms (§7). Without them, managed enrichment through treg is limited to providers whose own terms allow it.

## 1. The commercial model

- **Allowed.**
  - Terms §07: "Using the hosted treg.to API inside your own product — with your own billing layer and the pass-through attribution mechanics — is allowed; that is calling our API, not reselling it."
  - Terms §11: "If your product calls treg.to, uses `X-Treg-Meta` to tag calls by customer, and invoices from `usage/by-tag`, you are a **platform customer** of the hosted service — no special agreement is needed."
  - llms.txt: "Building treg into a product that bills its own users is allowed and encouraged, with no special agreement".
- **The condition is the tagging.** Both clauses describe the use through `X-Treg-Meta` and `usage/by-tag`, so every call carries the workspace id and our billing reconciles to that ledger. Tag values allow letters, digits and `. _ - :`, up to 128 characters and 5 pairs, and must not look like an email ([integrate.md](https://treg.to/integrate.md) §2). `org_<cuid2>` ids fit.
- **Price.** Terms §08: calls on treg's keys are billed "at the price shown for that endpoint before you call it — we add no markup." Two caveats:
  - "A few providers that sell only subscriptions carry a per-call rate treg set" ([skill.md](https://treg.to/skill.md)). For those, "the provider's price" is treg's price.
  - The code applies a margin rate at reserve and settle ([money.md](https://github.com/superdesigndev/treg/blob/840ca37/docs/context/architecture/money.md): "Margin is applied inside the module"). [INFERENCE] It is zero on treg.to, per §08. Reconciling `X-Treg-Cost-Micro` against the catalog price catches a change.
- **Price first.** The catalog price is an estimate; `X-Treg-Cost-Micro` is the settled cost. `X-Treg-Route-Max-Cost` refuses a call with a 402, before anything is charged, when its hold would pass the ceiling (integrate.md §1).
- **Per-workspace caps are not enough on their own.** Tag budgets are daily (`daily_cap_micro`), allow at most 3 dimensions, and are "advisory, not exact … Your prepaid balance is the hard limit" (integrate.md §3). One prepaid balance funds every workspace, so an empty balance fails every workspace's calls with a 402. Our credit ledger must refuse a call before it reaches treg.
- **treg's errors expose our account.** Its team-level refusals (`402 insufficient_balance`, `429 platform_daily_cap_reached`, `403 funds_required`) "contain *your* balance or a top-up URL" (integrate.md §3). They must never reach a workspace, least of all a linked workspace in agency mode, where costs are hidden.
- **Cold outbound is not barred.** The acceptable-use list bars using the Service to "send spam or bulk unsolicited email" (Terms §07). Our sending doesn't go through treg. treg's own [GTM engineering playbook](https://treg.to/gtm-engineering.md) covers cold outbound, and says of sending infrastructure: "Not treg."

## 2. Data protection

- **No DPA.** Neither treg.to nor its repository mentions a DPA for customers. The only transfer statement is privacy §10: "Data is processed mainly in the United States; where a transfer mechanism is required, we rely on the Standard Contractual Clauses offered by our processors." Those are treg's clauses with its own processors, not with us.
- **treg calls itself the controller.** Privacy §01: "For that service, we are the data controller." The operator is Superdesign Dev Pty Ltd. Hosting and the database are at Render in Oregon (privacy §06). There is no EU region, which conflicts with our EU hosting answer (blueprint §17, question 9).
- **Lookup keys are kept for analysis.** When call events are configured, treg emits identifiers (email, name, domain, phone, URL) as HMAC keys. "A team that opted out of the archive (`Org.archive_opt_out_at`) gets no answer columns; its input keys remain" ([call-events.md](https://github.com/superdesigndev/treg/blob/840ca37/docs/context/architecture/call-events.md)). HMAC keys under treg's secret are pseudonymous personal data, used for treg's own purposes. **Unverified:** whether treg.to configures call events; the code ships them off.
- **Only treg's privacy policy limits what it does with our calls.** The Terms have no non-compete and don't limit what treg builds from platform customers' usage. The privacy policy lists call-record uses as "Show teams who used what; enforce caps; investigate abuse" (§03) and says "We never sell personal data, credentials, or anything reached through them" (§04), but treg can add a purpose by notifying account holders first (§12).
- **Provider roles.** Hunter, People Data Labs, Prospeo and LeadMagic treat whoever receives their database data as an independent controller (§6). [INFERENCE] In the chain provider → treg → openlangen → workspace, treg is then a controller of what it receives, not only our sub-processor, unless its provider contracts say otherwise. This belongs in the lawyer review planned for Beta 1.
- **Sub-processors we would inherit** (privacy §06): Render (all stored data), Cloudflare (traffic and stored data), Grafana (service logs), AWS (keys), plus the upstream provider of each call. `review` and `feedback` text goes to TypeSafe AI, and `mark` reports result rows back to treg: we call none of them (§8).
- **People opt-out list.** A people tool answers 451 `opted_out` "where the deployment enables its people opt-out list" ([skill.md](https://treg.to/skill.md)). The code ships it off (`TREG_SUPPRESSION_ENABLED`, [suppression.md](https://github.com/superdesigndev/treg/blob/840ca37/docs/context/architecture/suppression.md)). Our own suppression list stays the source of truth.

## 3. The archive

- **Shared by default.** Answers served on treg's own key are recorded under a `public` scope that the same question from any team can hit ([archive.md](https://github.com/superdesigndev/treg/blob/840ca37/docs/context/architecture/archive.md), "Sharing"). "History is kept on purpose (per-key time series are a future data product)". A team's first hit pays full price, later hits 10% (skill.md). [INFERENCE] With it on, a workspace can receive another treg customer's stored answer: the shared contact database ADR 0004 avoids.
- **It keeps the questions too.** "The key row keeps the request shape (`req_method`, `req_url`, `req_headers`, `req_body`)" (archive.md, "The stored request body"), so the archive holds the domains, names and emails our workspaces look up.
- **The opt-out exists.** `PATCH /orgs/{id}/settings {"archive": false}`: "no lookup and no recording … The team is not served public answers either" (archive.md, "Opting out"). Privacy §09 says the same: a team admin "can stop the storing at any time in the team's settings."
- **The opt-out doesn't erase.** "Platform-key answers are public questions and stay by default." Removing public answers only we paid for takes an erasure run on request (`--include-sole-public`). So the switch goes off before the first call.

## 4. Routing and fallbacks

- **Direct calls don't fail over.** "treg does not silently pick or fail over between providers for you" ([README](https://github.com/superdesigndev/treg/blob/840ca37/README.md)). The routed `treg.<capability>` ids are opt-in. A team admin "can pin a job to one provider (`treg org pin`), and then calls to the job's other providers are refused" (skill.md).
- **Two fallbacks to turn off:**
  - **Overflow.** When treg's own account for a provider is out, the call can go through a third-party aggregator, charged at "the aggregator's price" and disclosed as `X-Treg-Served-Via: overflow:<name>` ([proxy-model.md](https://github.com/superdesigndev/treg/blob/840ca37/docs/context/architecture/proxy-model.md), "Overflow"). "a team can opt out" (README). It adds a party we haven't listed and changes the price after we quoted it.
  - **Own-key fallback.** A team key that answers 401, 402, 403 or 429 is retried on treg's key and billed to the balance; "a team can turn this off in its settings" (skill.md). It would spend credits on a call meant for a workspace's own key.

## 5. Reliability, liability and the licence

- **No commitments.** Terms §08: "There is **no uptime commitment and no support commitment**." treg "may change or discontinue the Service", with "a reasonable effort to give notice before anything that would cause you to lose data." The Terms don't say whether unspent prepaid balance is refunded if the service ends.
- **Suspension hits every workspace.** Terms §09: a team can be suspended "immediately where necessary" if it "breaches these Terms, endangers the Service or other users". All our workspaces share one team, so one workspace's abuse can stop managed enrichment for everyone. Pinned agent tokens (`treg org agent-new … --pin workspace=…`) and tag blocks limit what one workspace can do, but not this.
- **Liability.** Terms §12 caps it at "the greater of (a) the amount you paid us for the Service in the twelve months before the claim, or (b) US$100." Under §13 we indemnify treg against claims "that calls you made violated an upstream provider's terms." §14: Delaware law. §15: material changes come with notice, and continued use accepts them.
- **Licence.** The [LICENSE](https://github.com/superdesigndev/treg/blob/840ca37/LICENSE) is Apache 2.0 plus Additional Terms. Term 1 bars using the software "to provide a hosted, managed, or embedded service to third parties — for example offering it as a SaaS product, a managed registry service, or a component of a product or service that is sold, licensed, or otherwise commercially distributed to others — without the licensor's explicit prior written authorization." So:
  - hosted openlangen calls treg.to and never runs its own registry for customers;
  - the self-host compose file (ADR 0007) doesn't include the registry. A self-hoster uses their own treg.to token, or runs a registry for their own organization, which the licence permits;
  - an agency self-hosting openlangen for its clients uses treg.to, not its own registry;
  - no treg code goes into our repo, because the Additional Terms add restrictions the AGPL doesn't allow. We call the HTTP API with `fetch`. (The `@superdesign/treg` npm package declares plain Apache-2.0; we don't need it.)

## 6. Provider terms

Terms §05: "Some providers restrict reselling, redistributing, or storing their data. When you build on treg, including inside your own product, you must follow each provider's terms for the data you receive." treg's catalog doesn't record this per provider: 4 of its 177 catalog files carry a licence quote (`license_quote`), and none of the 4 is an enrichment provider.

Checked on 2026-12-02: providers that are both in treg's catalog for ADR 0004's jobs and on the blueprint's candidate list (§13.7), plus the signal sources. These are public terms only. treg's signed contracts with providers may grant more; we haven't seen them.

| Provider | treg jobs | Onward supply to our workspaces | Keeping results in the CRM | Fit on public terms |
|---|---|---|---|---|
| Hunter | email find and verify, domain search | Barred: "sharing or reselling Hunter data to third parties without prior written authorization from Hunter" ([content policy](https://hunter.io/transparency/content-policy) §4, August 2026) | Allowed: "CRM enrichment" (§3), with data minimization (§5) | No, without Hunter's written authorization |
| ZeroBounce | email verify | "The ZeroBounce API may not be used externally within a third party product, platform, or service under our standard Terms of Service"; external use needs prior approval ([API docs](https://www.zerobounce.net/docs/email-validation-api-quickstart/v2-getting-started)) | The customer owns validation data ([terms](https://www.zerobounce.net/terms-of-use) §4, 5 May 2026) | No, without its reseller programme |
| People Data Labs | people search, company search | No resale or access "to any third party" (§2.6.1); display only to the customer's own End Users (§2.2.1, §2.6.3) ([SSA](https://privacy.peopledatalabs.com/policies?name=services-subscription-agreement)) | "may not be saved in Customer databases … for longer than necessary" (§1.3); deleted at termination (§6.4) | No |
| Prospeo | email find, people search | "You may not resell, redistribute, publish, or disclose Output Data to any third party" without a resale arrangement ([terms](https://prospeo.io/terms-of-service) §1.2, 26 November 2026) | Only as the plan or order allows | No, without an order |
| Findymail | email find and verify | Not "available to a third party other than as contemplated in your subscription" ([AUP](https://www.findymail.com/acceptable-use-policy/), 23 May 2024); the [pricing page](https://www.findymail.com/pricing/) sells credit plans for "Reselling Findymail data" | No limit found | Depends on treg's plan |
| LeadMagic | email find and verify, people search, job postings | Allowed: "selling, reselling, licensing, sharing, redistributing, displaying, or embedding delivered results … does not require a separate Enterprise, reseller, or partner agreement" ([terms](https://leadmagic.io/legal/terms) §7.3, 12 November 2026) | Allowed; suppression notices are honoured within 10 business days and passed down | Yes |
| TheirStack | job postings | Showing its data in our product is allowed, but an API that returns its data is a "Data Product", which needs written consent ([terms](https://theirstack.com/en/docs/legal/terms-and-conditions) §4.12, undated) | Perpetual licence; CRM records keep a field naming TheirStack as the source (§4.5, §4.10) | Needs TheirStack's consent for treg |
| PredictLeads | hiring and funding signals | Only website terms are published, and they bar: "Sell, rent or sub-license material from PredictLeads" ([terms](https://predictleads.com/terms_and_conditions), 14 August 2026) | Not addressed | No, until we see a data licence |

## 7. Questions for treg

Send to dev@treg.to and privacy@treg.to:

1. A DPA with treg as our sub-processor: SCCs, its sub-processor list with a notice period for changes, our call records used only to run the service (never for rankings, data products or training), our team left out of call-event analytics, and erasure of our call records on request.
2. For each endpoint we name: written confirmation that treg's contract with the provider covers supplying results to our customers and their keeping them in their CRM.
3. Notice before price changes or discontinuation, a refund of unspent balance if the service ends, and suspension scoped to one tag instead of our whole team.
4. Whether treg.to runs call events and the people opt-out list.

## 8. If we go ahead

- **Before the first call:** archive off, overflow off, own-key fallback off, and `treg org pin` for each job.
- **One backend function makes every call.** It uses an org-scoped agent token and sends `X-Treg-Meta: workspace=<org id>` (the opaque id only, never a workspace name), `X-Treg-Route-Max-Cost` set to the price the user saw, and an `Idempotency-Key`. It stores `X-Treg-Call-Id` and `X-Treg-Cost-Micro` on the usage row.
- **No `mark`, `review` or `feedback` calls.** A mark tells treg "an email bounced, another source disagreed, or the user corrected it" ([feedback_contract.py](https://github.com/superdesigndev/treg/blob/840ca37/src/treg/feedback_contract.py)). Outcome data like this is what treg can't gather on its own, and what our cost per positive reply and per meeting (UX contract 8) depends on.
- **Credits are checked in our ledger before the call.** Each month, reconcile with `GET /orgs/<id>/usage/by-tag?key=workspace`: `attributed + unattributed == total`, with nothing unattributed.
- **Auto top-up is on,** in small amounts, with an alert on the balance.
- **treg's own refusals** (marked `X-Treg-Error: 1`) are handled on the server and never shown as they are.
