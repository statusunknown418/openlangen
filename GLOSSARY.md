# openlangen

An open-source CRM with a built-in cold outbound engine and an AI agent, for founder-led B2B teams and outbound agencies.

## Language

### Workspaces and billing

**Workspace**:
One team's space in openlangen: its records, members, mailboxes and settings.
_Avoid_: organization, org

**User**:
A person who signs in to openlangen. One user can be a member of several workspaces.
_Avoid_: account, login

**Member**:
A user's place in one workspace, with a role that decides what they may do there.
_Avoid_: seat, teammate

**Payer**:
Whoever a workspace's subscription is charged to. That is either the workspace itself, through a payment method one of its admins adds, or the agency user it's linked to.
_Avoid_: owner, billing admin, customer

**Agency mode**:
A user setting that moves the subscriptions of the workspaces the user links onto one payment method of theirs. It also white-labels those workspaces and hides their costs from everyone else in them.
_Avoid_: Agency Superuse, reseller mode

**Linked workspace**:
A workspace paid for by a user in agency mode. It keeps its own credits. It can unlink, and then it needs its own payment method again.
_Avoid_: client workspace, managed workspace, sub-account, child workspace

**Credit**:
Prepaid usage worth exactly one US dollar, spent on paid operations at the provider's price with no markup. Each workspace has its own balance, even when linked.
_Avoid_: points, tokens

**Top-up**:
A one-time purchase of extra credits.
_Avoid_: recharge, refill

**Overage**:
Usage past a workspace's credits. An admin can allow it up to a monthly limit, and it is billed at the end of the month.
_Avoid_: overdraft, auto top-up

**Grace period**:
The days a workspace keeps working after its payment stops, before it becomes read-only.
_Avoid_: dunning period

### Records

**Record**:
One entry of any object. Person, Company and Deal are built in.

**Person**:
A record for a human.
_Avoid_: contact, lead

**Company**:
A record for a business that people work at.
_Avoid_: account, organization

**Deal**:
A record of one possible sale. It has an amount, a currency, and a result of won or lost.
_Avoid_: opportunity

**Default currency**:
The currency a workspace's new deals get when none is given. It starts as US dollars.
_Avoid_: base currency, home currency

**Win probability**:
The estimated chance, from 0 to 100%, that a deal will be won.
_Avoid_: likelihood, deal score, confidence

**Pipeline**:
The ordered stages that a workspace's deals move through.
_Avoid_: funnel, board

**Stage**:
One step in a pipeline. Each deal is in exactly one stage.
_Avoid_: status, phase, column

**Meeting stage**:
The one stage in each pipeline that means a meeting with the deal's people is booked. A deal that reaches it counts as a meeting.
_Avoid_: booked stage, demo stage

### Changes and access

**Actor**:
Whoever makes a change: a member, Kyla, an outside agent, an API key or a job. Kyla, outside agents and jobs act on behalf of a member.
_Avoid_: author, caller, user

**Audit row**:
The lasting record of one change to a record: what changed, its old and new values, and the actor who made it.
_Avoid_: log entry, activity

**API key**:
A secret that lets an outside script read or change one workspace's data through the API, within the permissions chosen for it. It belongs to the workspace, not to the member who created it.
_Avoid_: token, access key

### Outbound

**Outbound**:
Finding people and contacting them first: plays, mailboxes and the unibox.
_Avoid_: outreach, campaign

**Play**:
One repeatable way to find and contact people. It defines:
- who to target and why now;
- where its people come from: an import, its own play runs, or both;
- the sequence of emails, with their variants;
- how much Kyla does on her own.

_Avoid_: campaign

**Play run**:
One scheduled pass of a play that finds new prospects. Each run finds no more people than the play's mailboxes can contact before the next run.
_Avoid_: sequence step, batch

**Prospect**:
A person a play found whom nobody has approved yet.
_Avoid_: candidate

**Mailbox**:
An email account connected to a workspace. Plays send from it, and its replies land in the unibox.
_Avoid_: inbox, sender, email account

**Daily limit**:
The most cold emails one mailbox may send in a day.
_Avoid_: quota, cap

**Ramp-up**:
The automatic, week-by-week raise of a newly added mailbox's daily limit until it reaches its target.
_Avoid_: warm-up

**Sending window**:
The days and hours a play may send in. Within it, emails go out at random intervals, the way a person sends them.
_Avoid_: schedule

**Unibox**:
One inbox for the replies to all of a workspace's mailboxes, linked to records.
_Avoid_: inbox

**Draft**:
Content that hasn't been sent yet: an email, a reply or a post.

**Assisted connect**:
A LinkedIn connection request that openlangen prepares (the profile and a suggested note) and a person sends by hand.
_Avoid_: auto-connect, LinkedIn automation

### Kyla and settings

**Kyla**:
openlangen's built-in AI agent.
_Avoid_: eve, assistant, copilot

**Change request**:
A set of pending changes to team settings, waiting for an admin to approve them.
_Avoid_: draft

**Suggestion**:
A change request that Kyla raises based on a workspace's results.

**Plugin**:
An installable package, built by openlangen or anyone, that adds abilities to a workspace. It uses openlangen's tools and the outside accounts the workspace has connected.
_Avoid_: app, mod, extension
