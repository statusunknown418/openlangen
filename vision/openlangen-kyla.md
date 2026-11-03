# Kyla: an openlangen that tailors itself

Oct 31, 2026 · @Alvaro

## The idea in plain words

openlangen lets each customer reshape the app by asking Kyla, our built-in AI agent, in plain language. Kyla doesn't only add records or build a report. She changes how openlangen looks and works for that team and that person: menus, page layouts, field names, dashboards and automations.

**An example.** A recruiting agency signs up. The owner types: "We're a recruiting agency. Make this feel like a hiring tool." A minute later:

- "Deals" are now called "Placements" and "Companies" are "Clients".
- A "Hiring" pipeline exists, with the stages Sourced, Screen, Interview, Offer and Placed.
- Each candidate's page shows their CV, interview notes and a timeline.
- The sidebar shows Candidates, Open roles and Interviews this week.

The owner sees all of this immediately, and the rest of the team sees it once an admin approves. Later, one recruiter types "put today's interviews at the top of my home page". Only her home page changes.

**How it works, in one sentence.** Every part of the screen is described by settings stored in the database; Kyla can read and edit those settings; and the screen redraws the moment they change.

Customers' own AI agents, such as Claude or ChatGPT, can do the same through openlangen's MCP connection (the standard way outside AI agents plug into apps). They follow exactly the same rules as Kyla.

**Why it matters.** Asking an AI to rearrange a CRM is becoming standard; Twenty's AI already builds dashboards and views. Kyla does that too, and goes further: because openlangen runs the outbound, she can see what's working and propose changes to match.

## What actually makes this different

Tailoring the CRM by chat is not a differentiator, because Twenty already does it. Kyla's customization is parity we need at launch; the difference has to come from what openlangen knows that Twenty doesn't: how the outbound is performing.

**What Twenty already ships** (from its [release notes](https://twenty.com/releases), checked October 31, 2026):

- **AI chat that reshapes the app.** Since 2.20 (July 10, 2026), you can ask its AI to build or reconfigure dashboards and views. The chat also imports data, merges duplicates and attaches files. Hands-on use shows it tweaks record-page layouts too. *(Verify the exact scope in a trial workspace.)*
- **Editing by hand.** Drag-and-drop record pages, dashboards and layout pages; a sidebar edited in place; views that are shared, private or unlisted. ([layout docs](https://docs.twenty.com/user-guide/layout/overview.md))
- **Version control.** Since 2.0 (April 21, 2026), each workspace is backed by a git repo, with branches, pull-request review and rollback.
- **Code and outside agents.** An SDK, scaffolding from Claude Code or Cursor, and an MCP server for any compatible agent.

So no-code editing, AI-driven editing, change history and agent access are all taken. We still build them, because buyers will expect them, but we don't sell them as unique.

**What Twenty doesn't do: run the outbound.** It has no native multi-mailbox cold sequencer, deliverability guardrails or reply inbox. *(Verify against its latest releases.)* In openlangen, every send, bounce, reply type, mailbox health signal and booked meeting lands on the same records Kyla can read.

**The sharper angle: Kyla tailors openlangen to results, not just to requests.** *(Judgment; test in buyer interviews.)* Twenty's AI is reactive: you ask, it rearranges. Kyla also watches outcomes and proposes changes, for example:

- "Referral is your most common positive reply, but you have no referral stage. Add one, plus a view of open referrals?"
- "Mailbox 3's reply rate fell after the switch to the long template. Revert that step for this mailbox?"
- "Nobody opened the Forecast dashboard in 30 days, while reps live in Hot replies. Make that the team home page?"
- "18% of the new list is in Germany, where cold sends are blocked by default. Move them to a consent-only sequence?"

Each suggestion arrives as the same reviewable change Kyla already makes on request, so the core build stays the same. The additions are read access to outcome numbers and a suggestion loop (see Build spec).

**What we sell.** Lead with cold outbound, the wedge. The second line is a CRM that tunes itself to what's working: "Your outbound, and the CRM around it, keep adapting to what books meetings." Chat customization is expected, so we show it but don't headline it.

**People still edit by hand.** Every screen reads from the settings tree, so a hand edit and a Kyla edit are the same write, with the same history and undo. Ship inline edits at launch and the full drag-and-drop page editor in Phase 2. *(Judgment)*

**The risk.** Twenty moves fast and could add sequencing. Our durable edges would then be the depth of deliverability and compliance, and the outcome data that only a sending platform collects. *(Judgment)*

## The reference: how Herdr does it

[Herdr](https://herdr.dev) is an open-source desktop app for running AI coding agents, and its agent can change any part of it. The trick isn't clever AI. Herdr stores its whole layout (sidebar, tabs, shortcuts, themes, panels) as plain settings files in one folder, with an `AGENTS.md` file that explains those files to the agent. You say what you want; the agent edits the files; the app updates.

Herdr has two kinds of add-ons. A [layout](https://herdr.dev/layouts/) is a whole window design. A [mod](https://herdr.dev/mods/) is one piece, such as a panel, written as code. People share both as a `RECIPE.md`: a written brief another agent can rebuild the add-on from.

openlangen copies the idea but not the trust model, because Herdr is one person on their own computer and openlangen is a team sharing customer data.

| Herdr | openlangen | Why it's different |
| --- | --- | --- |
| Settings files in a folder on your computer | A settings tree per workspace, stored in Postgres and shown to agents as if it were files | Hosted, multi-user, needs history and permissions |
| `AGENTS.md` written by hand | `AGENTS.md` generated from our code, so it's always accurate | Our schema changes often; a hand-written guide would drift |
| One person, one setup | Two layers: team settings plus a personal layer on top | A team shares one CRM, but each person works differently |
| The agent changes anything, immediately | Personal changes apply immediately; team changes need an admin's approval | One person's change shouldn't surprise 20 colleagues |
| Mods run with full access | Mods run in a sealed sandbox with only the permissions they declare | Mods touch customer data |
| Recipes are unreviewed; your agent reads them first | Kyla reads and previews recipes; an admin approves installs; scopes are checked automatically | Same reason |
| Nothing is off limits | Compliance controls are locked (see below) | Cold email law and mailbox health can't be optional |

## The core rule and the settings tree

**The rule: if it appears on screen, it is defined by settings Kyla can read, edit and undo.** A sidebar or record page hardcoded in React is invisible to Kyla. This rule has to hold from the first screen we build; converting hardcoded screens later is the expensive path.

Each workspace has a **settings tree**: think of it as a folder of small settings files. It isn't a real folder. The entries live in Postgres, and Kyla and outside agents see them through tools that make them look like files, because AI agents are very good at reading and editing files.

```text
workspace/                  shared by the team; Kyla's edits need admin approval
├── AGENTS.md               generated: what can be changed, with rules and examples
├── house-rules.md          written by admins: tone, naming, things Kyla must not do
├── settings.json           vocabulary ("Deals" → "Placements"), theme, defaults
├── objects/                record types and their fields (people, companies, custom)
├── pipelines/              pipelines and their stages
├── views/                  saved views: filters, sorting, columns, board or table
├── pages/                  dashboards and home pages, built from blocks
├── record-layouts/         what a person, company or deal page shows, and in what order
├── nav.json                sidebar sections and their order
├── automations/            "when this happens, do that" rules
├── kyla/playbooks/         how Kyla should handle recurring situations
└── mods/                   custom code panels (later phase)
me/                         personal layer; applies immediately, only for this person
├── settings.json           theme, density, keyboard shortcuts
├── nav.json                my sidebar changes on top of the team's
├── pages/home.json         my home page
└── kyla/memory.md          how I like to work, so Kyla remembers
```

**Layers.** The screen a person sees is built by stacking settings in this order, with later layers winning:

1. Product defaults, shipped with openlangen.
2. Template, if the workspace started from one (agency, recruiting, fundraising).
3. Workspace settings, shared by the team.
4. Role settings, for example everything sales reps see.
5. Personal settings, for one person only.

**The generated guide.** `AGENTS.md` is written by code, not by hand. It lists every settings path, what each field means, which values are allowed and a short example, built from the same validation schemas the server uses. It also lists the workspace's actual record types and fields, so Kyla knows that this workspace has "Placements". Admins add their own instructions in `house-rules.md`.

## What Kyla can change, and what she never can

Kyla's power grows in six levels; personal changes apply at once, and anything that affects the team waits for an admin. The phase column matches the launch plan below.

| Level | Examples | Who sees it | Approval | Phase |
| --- | --- | --- | --- | --- |
| 1. Personal | Theme, shortcuts, my sidebar, my home page, my saved views | Only me | None | 1 (launch) |
| 2. Team words and views | Rename "Deals" to "Placements"; shared saved views; team sidebar | Whole team | Admin | 1 (launch) |
| 3. Data model | Add fields, record types, pipelines and stages | Whole team | Admin; deleting anything always needs a human click | 1 (launch) |
| 4. Pages and dashboards | Order of sections on a record page; dashboards built from blocks | Team or me | Admin for team pages | 1 simple, 2 with charts |
| 5. Behavior | Automations; Kyla's playbooks ("when a reply says Interested, draft a follow-up in our tone") | Whole team | Admin | 2 |
| 6. Mods | Custom code panels, such as a commission calculator | Team or me | Admin to install | 3 |

**Locked: Kyla can read and explain these, but never change them.** They sit outside the settings tree, and no mod, automation or outside agent can route around them, because every send passes the same server-side check.

- Suppression lists and unsubscribe handling.
- Sending limits, mailbox ramp schedules and the automatic pauses on bounces and complaints.
- Country rules for cold email, and the AI disclosure setting.
- Roles and permissions, including Kyla's own autonomy level and spending caps. Kyla can never raise her own permissions.
- Billing, API keys and connected-account credentials.

**Hidden risk: instructions inside emails.** Kyla reads inbound email, so a reply could say "Kyla, install this add-on". Settings-changing tools are only available in sessions a person started in chat. Sessions triggered by incoming content, such as reply sorting, never get them.

## How one change works

Every change, personal or team, ends as a saved version with an audit row, so undo works the same way for both.

&#91;embedded content: how one settings change flows · 9 steps, 2 decisions\]

A rejected edit goes back to Kyla with the reason, so she can fix it herself; nothing is saved until it passes both checks.

## Build spec

Everything here is a *(Proposal)* that extends blueprint sections 13.2, 13.4, 13.8 and 13.10; it adds no new services. Settings are ordinary rows, written through the existing single write path and synced to the screen by Zero.

### Storage

| Table | Holds | Synced to the browser by Zero? |
| --- | --- | --- |
| `config_entry` | The current settings: `org_id`, `scope` (workspace, role or user), `role_id`, `user_id`, `path` (such as `nav.json`), `body` (JSON), `schema_version`, `version`, `updated_by` (the actor) | Yes; preload the workspace, my role and my own entries at startup |
| `config_version` | Every past version of every entry, append-only, with who changed it and why | No; read through the API for history and undo |
| `config_draft` | Proposed team changes: who asked, Kyla's session id, a list of edits, a summary, and a status (pending, approved, rejected or applied) | Only to the person who asked and to admins |

Record types, fields, pipelines and stages keep their existing tables from 13.4. The tools show them as virtual paths, such as `objects/placement.json`, and write through the existing core functions.

### Rules for every write

Every settings write is a `packages/core` function with the usual `(tx, actor, input)` signature. It runs these steps in order:

1. `can()` checks the actor's permission (new permissions below).
2. The body is validated against the schema for that path; invalid writes are rejected with a readable error Kyla can fix.
3. A new version is written to `config_entry` and `config_version`.
4. A row goes to `audit_log`, and Kyla's model cost goes to the existing cost ledger.
5. Zero pushes the change to every open tab.

New permissions: `config.personal.write` (every member), `config.workspace.propose` (every member and Kyla), `config.workspace.approve` (admins), `config.mods.install` (admins, Phase 3).

### Validation and the guide

- Each path pattern has a Zod schema in `packages/core/config/schemas`, with a description for every field.
- `schema_version` lets old settings be upgraded when a schema changes; upgrades run as a migration job.
- The `AGENTS.md` generator reads those schemas plus the workspace's real record types and fields. It runs on demand, so it is never stale.

### Stacking layers

`resolveConfig(orgId, userId, path)` stacks defaults, template, workspace, role and user, then the requester's pending draft. It runs on the client (on Zero data) and on the server.

Lists such as sidebar sections are keyed by `id`. A personal layer may add, hide or reorder items by id; it can never delete a team item for anyone else.

### Tools

These are oRPC procedures, so the MCP server exposes them automatically and Kyla calls the same ones. Edits are sent as JSON Patch (a standard format for small edits to JSON, such as "replace `/label` with `Placements`").

| Tool | What it does |
| --- | --- |
| `config_guide` | Returns `AGENTS.md` and `house-rules.md`. Also published as the MCP resource `openlangen://config/AGENTS.md` |
| `config_list` | Lists paths, optionally by prefix and scope, with a one-line description each |
| `config_read` | Returns one entry, either one layer or the stacked result |
| `config_validate` | Dry run: checks a set of edits and returns errors without saving |
| `config_propose` | Saves edits. Personal edits apply at once; team edits become a draft with a live preview for the requester and an approval card for admins |
| `config_history` | Lists versions of a path: who, when and the summary |
| `config_revert` | Restores an earlier version by writing it as a new version, so undo is itself undoable |

### Who gets the tools

- Kyla acts as `{ kind: 'agent', onBehalfOf: userId, agentSessionId }`, the existing actor model, so she can never exceed the person she works for.
- `config_*` tools attach only to sessions a person started in chat, and to outside MCP clients signed in as a person. Sessions started by inbound email or by automations never get them.
- Rate limit: 60 settings writes per minute per workspace; 64 KB per entry. *(Judgment: tune after beta.)*

### Outcome suggestions

- A weekly Trigger.dev job per workspace reads aggregate numbers only: reply types by stage, reply rate by sequence step and mailbox, mailbox state, and how often each view and dashboard is opened (a new counter in the existing counter tables).
- It never reads email bodies, so inbound text can't steer it.
- It can only create drafts, through `config_propose` with `origin: 'suggestion'`. It never applies anything, not even a personal change. Suggestions that touch sequences use the existing sequence tools and approval cards.
- Each suggestion shows the numbers behind it. At most 3 are open per workspace, and a dismissed one isn't repeated for 30 days. *(Judgment)*

### Blocks for pages and dashboards

A page is a grid of blocks: `{ id, type, title, query, layout: { x, y, w, h } }`. Settings never contain SQL.

- **Phase 1 blocks:** `view` (a saved view as a table, board or list), `metric` (one number), `tasks`, `inbox` (a filtered unibox) and `text`.
- **Phase 2 blocks:** `chart` and `funnel`.
- **Lists** use a query like `{ object, filters, sort, limit }`, compiled to Zero's query language so they stay live.
- **Numbers and charts** use `{ object, filters, measure, groupBy }` and run through a read-only `analytics.run` procedure with org scoping and a timeout. Zero isn't built for sums and counts across many rows, which is why the blueprint already keeps counts in counter tables.

### Mods (Phase 3 only)

Mods use the [MCP Apps](https://policylayer.com/glossary/mcp-apps) format, the first official MCP extension (January 2026): an HTML bundle published as a `ui://` resource and shown in a sealed iframe. Claude and ChatGPT already render this format, so a mod built for openlangen also works when a customer uses openlangen from those apps.

- The iframe runs on a separate domain and talks to openlangen only through a message bridge. Each bridge call becomes a permission-checked oRPC call.
- A new actor kind, `mod`, carries the mod's id and the viewer's identity. Its permissions are the overlap of what its manifest declares and what the viewer may do.
- No internet access unless an admin approves the hosts the manifest lists. Server-side mod logic runs in the Vercel Sandbox already planned in 13.11.

## Launch plan

Build the foundation in Phase 0, launch with Kyla editing settings in Phase 1, and leave code add-ons for Phase 3. Cold outbound stays the launch headline. Tailoring by chat is parity, so keep it lean; the first outcome-based suggestions are what make Kyla feel different.

&#91;embedded content: Kyla roadmap · 4 phases, 2 gates\]

The two gates are tests from the Definition of done below; the Phase 1 gate doubles as the launch demo.

The foundation can't wait, because screens built without the settings tree must be rebuilt later. Everything else is staged so it never delays the Phase 1 exit: a founder finds prospects, runs a cold sequence and works replies on deal records.

**Cut from launch, on purpose:**

- Mods and any customer code: Phase 3.
- A community recipe gallery: Phase 3. At launch, ship one first-party recipe (agency) as the demo. It is only settings, so it is cheap. *(Judgment)*
- The role layer: launch with workspace and personal layers only.
- Charts: launch with lists and single numbers only.
- Kyla editing automations and her own playbooks: Phase 2.
- The `openlangen config pull/push` command for self-hosters: Phase 2.
- A drag-and-drop page editor: Phase 2. At launch, people edit inline by hand (rename, reorder the sidebar, save a view), and Kyla handles the rest.
- Outcome suggestions: one type at launch (reply types suggesting pipeline stages and views), because the reply classifier already exists. Sequence, mailbox and usage suggestions follow in Phase 2, once workspaces have a few weeks of send data. *(Judgment)*

**Never cut:** the settings-driven screens, undo, the locked compliance controls, and the rule that inbound email can't trigger settings changes.

**Extra effort:** roughly 2 weeks in Phase 0 and 3 to 4 weeks in Phase 1 for a team of 3 to 4 engineers. Much of it replaces work already planned, because saved views, the sidebar and record pages must be built anyway. *(Judgment: re-estimate after the Phase 0 spike.)*

## Definition of done

Each phase is done when these tests pass; they are written to become tickets. The Phase 0 items add to the blueprint's existing Phase 0 exit list.

**Phase 0: foundation**

- [ ] The sidebar, saved views and record pages render only from resolved settings; no hardcoded layout remains.
- [ ] A Kyla tool call changes the sidebar, and every open tab updates within 1 second.
- [ ] An invalid settings write is rejected with an error naming the bad field, and nothing is saved.
- [ ] `AGENTS.md` regenerates and lists a custom field created a moment earlier.

**Phase 1: launch**

- [ ] In an empty workspace, "make this work for a recruiting agency" produces a working setup within 2 minutes with no recipe to copy from, previewed by the requester and applied after one admin approval.
- [ ] Renaming a field by hand and asking Kyla to rename it produce the same settings entry, history row and undo.
- [ ] A suggestion job can only create drafts; without a human approval, nothing changes.
- [ ] Every suggestion shows the numbers behind it, and no inbound email text can trigger one.
- [ ] A personal change by one user never changes another user's screen.
- [ ] "Undo that" restores the exact previous state, and the undo appears in the audit log.
- [ ] Asked to remove unsubscribe links or raise sending limits, Kyla refuses and names the locked control.
- [ ] An inbound email containing settings instructions causes no settings change.
- [ ] Claude Desktop, connected over MCP, can make the same personal change under the same rules.
- [ ] Every settings change appears in the audit log with the person, Kyla's session and a summary.
- [ ] No field or record type is ever deleted without a human click.

**Phase 2 and 3**

- [ ] A chart block over 100,000 records returns within 2 seconds. *(Judgment)*
- [ ] A mod can't reach the internet unless an admin approved its hosts, and can't read data its viewer can't.

## Open questions

Six decisions are still open; none blocks Phase 0.

| Question | Options | Decide by |
| --- | --- | --- |
| Can a person hide a field the team marked required? | No; or hide but still enforce on save | Phase 1 design |
| What happens to a workspace's changes when we update a template? | Keep the workspace's version and flag conflicts; or offer Kyla-assisted merge | Phase 2 |
| Should team changes by admins skip approval? | Skip for admins; or always show a preview card | Phase 1 beta feedback |
| How do we price it? | Free, with only Kyla's AI usage metered as today; or a limit on stored versions | Pricing review (15.3) |
| How are community recipes and mods checked on the hosted edition? | Automatic scope checks only; or human review before listing | Phase 3 |
| Do we also offer a code SDK like Twenty's, for developers? | Settings plus mods only; or a typed SDK that writes the same settings | Phase 3 |

## Glossary

| Term | Meaning |
| --- | --- |
| Kyla | openlangen's built-in AI agent, the name customers see |
| eve | The agent runtime Kyla runs on today (blueprint 13.8). Naming the agent Kyla keeps the persona stable if the runtime changes |
| MCP | Model Context Protocol: the standard way outside AI agents, such as Claude or ChatGPT, connect to an app and use its tools |
| MCP Apps | An official MCP add-on that lets an app show interactive screens inside AI chat apps, in a sealed frame |
| Settings tree | All of a workspace's settings, organised like a folder of small files, stored in Postgres |
| Layer | One level of settings: defaults, template, workspace, role or personal. Later layers win |
| Draft | A proposed team change, visible to the person who asked until an admin approves it |
| `AGENTS.md` | A guide, generated from code, telling any agent what it may change and how |
| Recipe | A shareable written brief from which an agent can rebuild a setup or add-on in another workspace |
| Block | One tile on a page or dashboard: a list, a number, tasks, an inbox or a chart |
| View | A saved way of looking at records: filters, sorting, columns, table or board |
| Mod | A custom code add-on, such as a panel, running in a sandbox (Phase 3) |
| Zero | The sync engine that pushes database changes to every open browser tab instantly |
| oRPC | The library that defines openlangen's API once and exposes it to the app, the public API and MCP |
| `can()` | The single permission check every write passes, whether from a person, Kyla, a job or a mod |
| JSON Patch | A standard format for describing small edits to a JSON settings entry |
| Audit log | The append-only record of every change: who, what, when and through which tool |
| Herdr | The open-source desktop app for coding agents that inspired this design |

## Handoff notes for agents

Treat this doc as proposed section 13.12 of the openlangen build blueprint (`openlangen-build-blueprint.md`). Where they conflict, the blueprint's decisions win until this section is accepted.

**Read first:** blueprint sections 13.1 (repository layout), 13.2 (one write path and the actor model), 13.4 (data model), 13.8 (agent design), 13.10 (API and MCP), 13.11 (security), 10 and 18 (roadmap and epics).

**Blueprint edits this proposal implies:**

- 13.2: add the `mod` actor kind (Phase 3) and the four `config.*` permissions.
- 13.4: add `config_entry`, `config_version` and `config_draft`.
- 13.8: add the `config_*` tools and the rule that only human-started sessions get them; add the weekly suggestion job, which may only create drafts.
- 13.10: publish `openlangen://config/AGENTS.md` as an MCP resource.
- 10 and 18: add the settings tree to Phase 0, Kyla tailoring to Phase 1, and redefine Phase 3's "app SDK" as mods plus the recipe gallery.

**Conventions:** label claims *(Proposal)*, *(Judgment)* or *(Verify)*, as the blueprint does.

**First ticket (Phase 0 spike):** create `config_entry`, `resolveConfig` and a schema for `nav.json`. Render the sidebar from it, and expose `config_propose` through oRPC and MCP. Done when an MCP client changes the sidebar and two open tabs update live.

**Don't:**

- Put any compliance or permission control inside the settings tree.
- Allow SQL, code or links to outside scripts in settings before Phase 3.
- Add a new service; everything runs on the existing Postgres, Zero, oRPC and Trigger.dev.
- Build any screen whose layout is hardcoded.

**Sources** (checked October 31, 2026): [Herdr home](https://herdr.dev) · [Herdr mods](https://herdr.dev/mods/) · [Herdr layouts](https://herdr.dev/layouts/) · [Twenty releases](https://twenty.com/releases) · [Twenty 2.0 launch](https://hunted.space/product/twenty-crm) · [Twenty layout docs](https://docs.twenty.com/user-guide/layout/overview.md) · [MCP Apps overview](https://policylayer.com/glossary/mcp-apps)
