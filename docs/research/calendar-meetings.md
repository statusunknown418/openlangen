## Answers (2026-11-04)

Short answer to "if we have access to the user's Google Calendar, we can know their meetings, right?": **yes, for any non-private event on a calendar the connected user can see.** An external attendee's email on the event is the join key to a contact or deal. There are limits: meetings sit only on the calendars of mailboxes that are connected, and private events and events with no invitees can't be matched. Sources were fetched on 2026-11-04.

1. **Google Calendar API**
   - **Scope classes.** Google's scope pages list the Calendar scopes but don't label them ([Calendar scopes](https://developers.google.com/workspace/calendar/api/auth), [all scopes](https://developers.google.com/identity/protocols/oauth2/scopes)). Google says the labels appear in the Cloud Console: "Scopes you specify are grouped into sensitive or restricted categories" ([restricted verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification)). The evidence:
     - Google's own example: "Examples of sensitive scopes include reading events stored in Google Calendar" ([sensitive verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)).
     - The Workspace admin console keeps "high-risk OAuth scopes" lists for Gmail, Drive/Docs and Chat only. No Calendar scope is on them ([admin help](https://support.google.com/a/answer/7281227)).
     - **[INFERENCE]** `calendar.readonly`, `calendar.events.readonly`, `calendar.events` and `calendar.events.owned` are **sensitive, not restricted**, so they need no CASA assessment. **Unverified:** the exact class of each of the six scopes, including whether `calendar.freebusy` and `calendar.calendarlist.readonly` are non-sensitive. Check the Cloud Console Data Access page. Tried: the scope pages above, [FAQ 9110914](https://support.google.com/cloud/answer/9110914) and [FAQ 13463817](https://support.google.com/cloud/answer/13463817).
   - **Verification.** Sensitive scopes "require review by Google before any Google Account can grant access", and review "can take up to 10 days" ([sensitive verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification)).
     - Admin-trusted apps are exempt: "An administrator can add a third-party app to the list of trusted apps … Users that don't already have the app can install it (whether the app is verified or not)" ([exemptions](https://support.google.com/cloud/answer/13464323)). So **yes, trusting the app avoids verification**, just as it already does for `gmail.send` (see `mailbox-oauth-paths.md`).
     - Trust also matters at the admin level. "If you set Calendar access as Restricted, only internal and third-party apps configured with a Trusted or Specific Google data access setting can access Calendar data" ([admin help](https://support.google.com/a/answer/7281227)).
     - **Unverified:** the 100-user cap for an unverified, Trusted app spread across many customer domains. This is the same open question as in the mailbox doc.
     - **[INFERENCE]** Add the scope to the existing Google app through incremental auth. The policy says to request access "in context (via incremental auth) whenever you can" ([User Data Policy](https://developers.google.com/terms/api-services-user-data-policy)).
   - **Push notifications (`events.watch`)** ([push guide](https://developers.google.com/workspace/calendar/api/guides/push)):
     - Requests need `id` ("Maximum length: 64 characters"), `type: web_hook`, and an `address` that "must use HTTPS" with a valid, not self-signed, certificate. The optional `token` is capped at "256 characters".
     - Expiry: "`params.ttl` … Default is 604800 seconds", which is 7 days ([events.watch](https://developers.google.com/workspace/calendar/api/v3/reference/events/watch)). "There's no automatic way to renew a notification channel … you must replace it with a new one". **Unverified:** the maximum TTL, which isn't documented.
     - Scope of a channel: "Events and ACLs are per-calendar". Payloads: notifications "do not include a message body". Reliability: "Notifications are not 100% reliable … the application still syncs even if no push messages are received."
   - **Sync tokens** ([sync guide](https://developers.google.com/workspace/calendar/api/guides/sync)):
     - Store `nextSyncToken`, which arrives "only on the very last page". Incremental results "will always contain deleted entries".
     - If the token is invalidated, the server returns **`410`**, which "should trigger a full wipe of the client's store and a new full sync."
     - A `syncToken` can't be combined with `iCalUID`, `orderBy`, `privateExtendedProperty`, `q` or `sharedExtendedProperty` ([events.list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list)).
   - **Quotas** ([quota](https://developers.google.com/workspace/calendar/api/guides/quota)):
     - "Per minute per project | 10,000 requests" and "Per minute per user per project | 600 requests".
     - Daily billing threshold: "Per day per project | 1,000,000 requests". Charges for exceeding it are "planned … later in 2026".
     - Errors come back as `403 usageLimits` or `429 usageLimits`. Projects created on or after 2026-05-01 get these new quotas.

2. **Microsoft Graph**
   - **Consent.** Delegated `Calendars.Read` lists "AdminConsentRequired | Yes | No" (application | delegated). Delegated `Calendars.ReadBasic` ("except for properties such as body, attachments, and extensions") and delegated `Calendars.ReadWrite` also say No ([permissions](https://learn.microsoft.com/en-us/graph/permissions-reference)). So **no admin consent by default**. The tenant consent policy and publisher verification caveats in `mailbox-oauth-paths.md` §3 still apply.
   - **Change notifications** ([subscription](https://learn.microsoft.com/en-us/graph/api/resources/subscription?view=graph-rest-1.0)):
     - Lifetime for Outlook message, event and contact: "10,080 minutes (under seven days)". With resource data: "1440 minutes (under one day)".
     - A requested expiry under 45 minutes is raised to 45 minutes.
     - Validation must be answered "within 10 seconds". Delivery counts once the endpoint returns 2xx "within 3 seconds"; otherwise Graph retries "for up to 4 hours" ([webhooks](https://learn.microsoft.com/en-us/graph/change-notifications-delivery-webhooks)).
   - **Delta queries** ([events delta](https://learn.microsoft.com/en-us/graph/delta-query-events)):
     - Use `GET /me/calendarView/delta?startDateTime=…&endDateTime=…`, then follow `@odata.nextLink` and `@odata.deltaLink`. "`$select` is not supported". Each calendar is tracked separately.
     - Delta over a calendar without a date range "is currently available only in the beta version".
     - The least-privileged delegated permission listed is `Calendars.Read` ([event-delta](https://learn.microsoft.com/en-us/graph/api/event-delta?view=graph-rest-1.0)).
     - Failures: `410 Gone` means "restart with a full synchronization". Expired tokens return errors "such as `syncStateNotFound`" ([overview](https://learn.microsoft.com/en-us/graph/delta-query-overview)).
   - **Throttling.** "10,000 API requests in a 10-minute period" and "Four concurrent requests", per app and mailbox ([limits](https://learn.microsoft.com/en-us/graph/throttling-limits)).

3. **Detecting booked meetings**
   - **Google event fields** ([Event](https://developers.google.com/workspace/calendar/api/v3/reference/events)):
     - `attendees[].email`: "The attendee's email address, if available".
     - `attendees[].responseStatus`: `needsAction`, `declined`, `tentative` or `accepted`.
     - `attendees[].self`: whether the entry "represents the calendar on which this copy of the event appears".
     - `attendees[].resource`: marks rooms.
     - `organizer.email` and `organizer.self`.
     - `eventType`: `default`, `outOfOffice`, `focusTime` and others.
     - `attendeesOmitted`: "attendees may have been omitted".
   - **Graph event fields** ([event](https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0), [attendee](https://learn.microsoft.com/en-us/graph/api/resources/attendee?view=graph-rest-1.0), [responseStatus](https://learn.microsoft.com/en-us/graph/api/resources/responsestatus?view=graph-rest-1.0)):
     - `attendees[].emailAddress`.
     - `type`: `required`, `optional` or `resource`.
     - `status.response`: `none`, `organizer`, `tentativelyAccepted`, `accepted`, `declined` or `notResponded`.
     - `organizer`, `isOrganizer` and `iCalUId`.
   - **[INFERENCE] Matching rule.** An event counts as an external meeting when all of these hold:
     - `eventType = default` and it isn't cancelled;
     - it has at least one non-resource attendee who didn't decline and whose email is outside the workspace's domains;
     - that email matches a contact on an open deal, or its domain matches the deal's company.
   - **Calendly.** It offers two modes ([notifications](https://calendly.com/help/calendly-scheduling-notifications)):
     - "Calendar invitation (most common)": "Your calendar creates the event and adds your invitee as a guest", so the prospect is an attendee.
     - "Email confirmation": "An event is added to the host's calendar", and the invitee gets an .ics file. **Unverified:** whether the invitee appears in `attendees` in this mode.
   - **Cal.com / Cal.diy.** Bookings are created in the calendar chosen under "Add events to" ([help](https://cal.com/help/my-account/calendars-and-conferencing.md)). The Google integration writes the host as `organizer: true` plus the booker's attendees with `responseStatus: "accepted"`, and calls `events.insert` with `sendUpdates: "none"`; Cal.com emails the invites itself ([CalendarService.ts](https://github.com/calcom/cal.diy/blob/main/packages/app-store/googlecalendar/lib/CalendarService.ts)). So the booker's email is on the host's event.
   - **HubSpot** ([calendar sync](https://knowledge.hubspot.com/integrations/use-hubspots-integration-with-google-calendar-or-outlook-calendar)):
     - Which events: "When you create a meeting in Google Calendar or Outlook Calendar and invite a contact who exists in your HubSpot account, the meeting will appear on their contact timeline". "Only events created … while the integration is active will sync". Sync covers the primary calendar only.
     - Matching: "will only log on the timeline of contacts that already exist … HubSpot won't automatically create contact records". The guest must use "the same email address in their contact record's Email property".
     - Internal and private: "HubSpot automatically prevents any events from being added for members of your organization based on email domain (your HubSpot account's target and connected domains), and existing users." "Doesn't sync private calendar events".
   - **Attio** ([view meetings](https://attio.com/help/reference/email-calendar/view-emails-and-meetings), [sync](https://attio.com/help/reference/email-calendar/email-and-calendar-syncing), [privacy](https://attio.com/help/reference/email-calendar/keep-emails-and-calendar-events-private)):
     - Which events: "Each non-private calendar event creates a meeting in Attio."
     - Matching to people: "A meeting appears when a participant's email address matches an email address on the record". Matching to companies: "a participant's email address has a domain that matches the company domain". By default it creates records for "every person on your calendar".
     - Internal: "events involving only internal or otherwise Protected participants are hidden … If an email or calendar event also includes a participant who is not Protected, it remains visible."
   - **Folk** ([Google sync](https://help.folk.app/en/articles/4970606-import-contacts-from-google), [internal interactions](https://help.folk.app/en/articles/13056598-security-internal-and-sensitive-interactions)):
     - Which events: it imports "calendar events (event content, name, date, and participants)", except "Recurring events", events "more than 1 month in the future" and "Events with more than 20 attendees". It requests `calendar.readonly`.
     - Internal: an internal interaction is one "exclusively between workspace team members"; people on "your company email domain" count as internal too. It is hidden when "Hide internal interactions" is on (Premium and Custom plans).

4. **Privacy**
   - **What Google requires.** Workspace Limited Use rules "apply to data derived from both Sensitive and Restricted scopes" ([Workspace policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy)):
     - Use is limited to "your appropriate use case or features that are visible and prominent in the requesting application's user interface".
     - Transfers are allowed only to provide those features "with the user's consent", for security, for legal compliance, or in an M&A with consent.
     - Humans may read the data only with "explicit consent", in aggregated and anonymized form, or for security or legal reasons.
     - Prohibited: ads, data brokers, credit-worthiness, and training AI "beyond that specific user's personalized model".
     - A Limited Use disclosure statement must be published. The note adds that Google's ToS "prohibits … creating permanent copies of Google User data".
     - The base policy is in the [User Data Policy](https://developers.google.com/terms/api-services-user-data-policy#additional_requirements_for_specific_api_scopes).
   - **[INFERENCE] Data-minimizing design:**
     - Fetch events through the sync and push flow, but persist only events that match a CRM record under rule §3.
     - For each kept event, store only: `id`/`iCalUID`, start and end, title, matched attendee emails and response status, the organizer, and a meeting-link flag.
     - Drop descriptions, non-matching attendees and all unmatched events in memory. Keep only the sync token per calendar.
     - On Microsoft, use `Calendars.ReadBasic` to exclude event bodies.
     - Delete events on disconnect, and when they leave the sync window.
     - Kyla may read stored meetings only as a visible, user-invoked feature. Disclose that the LLM provider processes this data, and never use it for training.

5. **Own scheduling later**
   - **Cal.diy facts:**
     - Repo: [calcom/cal.diy](https://github.com/calcom/cal.diy). The GitHub API returns the same repo (id 350360184, created 2021-03-22) for `calcom/cal.com`, so this is the **original repo renamed, not a new fork** ([API](https://api.github.com/repos/calcom/cal.com)).
     - License: MIT, changed in commit `ab21c7f` "refactor: Cal.diy (#28903)" on 2026-04-15 ([LICENSE history](https://api.github.com/repos/calcom/cal.diy/commits?path=LICENSE)). Cal.com's post says: "We changed Cal.diy's license from AGPL 3.0 to MIT". It is "maintained by former Cal.com interns" ([eng post](https://cal.com/blog/cal-diy-open-source-to-closed-source)).
     - Status: the README says "Use at your own risk … strictly recommended for personal, non-production use". It describes a "fork of Cal.com with all enterprise/commercial code removed" that drops Teams, Organizations, Workflows, SSO and Routing Forms ([README](https://github.com/calcom/cal.diy)).
     - Activity: not archived; last push 2026-11-03; 15 commits since 2026-10-05; latest release v6.2.0 on 2026-03-01, before the rename ([commits](https://api.github.com/repos/calcom/cal.diy/commits), [releases](https://api.github.com/repos/calcom/cal.diy/releases)).
     - Stack: Next.js, tRPC, Prisma and Yarn 4.
   - **Cal.com licensing.** Closed source since 2026-04-14: "Cal.com is going closed source … releasing a version of our codebase to the community under the MIT license as Cal.diy" ([post](https://cal.com/blog/cal-com-goes-closed-source-why)).
   - **What a minimal scheduler needs:**
     - **Availability:** Google `freebusy.query` accepts `calendar.freebusy` or `calendar.events.freebusy`, among others ([freebusy](https://developers.google.com/workspace/calendar/api/v3/reference/freebusy/query)). Graph `getSchedule` needs least-privileged `Calendars.ReadBasic` ([getSchedule](https://learn.microsoft.com/en-us/graph/api/calendar-getschedule?view=graph-rest-1.0)).
     - **Time zones:** IANA zones, which Cal.diy recently patched ("add America/Coyhaique", [commits](https://api.github.com/repos/calcom/cal.diy/commits)).
     - **Booking page:** a public route, a slot picker and a form.
     - **Confirmations:** iTIP `REQUEST` and `CANCEL` .ics ([RFC 5546](https://www.rfc-editor.org/rfc/rfc5546)). Cal.diy's [generateIcsFile.ts](https://github.com/calcom/cal.diy/blob/main/packages/emails/lib/generateIcsFile.ts) uses `method: status === "CANCELLED" ? "CANCEL" : "REQUEST"`.
     - **Reschedule and cancel:** signed links plus calendar event update and delete.
     - **Google Meet:** `conferenceData.createRequest` with `"hangoutsMeet"` and `conferenceDataVersion=1`; writes need `calendar.events` or `calendar.events.owned` ([Event](https://developers.google.com/workspace/calendar/api/v3/reference/events)).
     - **Teams:** set `isOnlineMeeting` with `onlineMeetingProvider: teamsForBusiness` using `Calendars.ReadWrite`, which has no admin consent ([event](https://learn.microsoft.com/en-us/graph/api/resources/event?view=graph-rest-1.0)).
   - **[INFERENCE] Sizing, in specs of a week or less each.** In-house it's about **6 specs**:
     - (S1) calendar write scopes and a free/busy adapter for Google and Graph;
     - (S2) availability rules and a slot engine with DST, buffers and minimum notice;
     - (S3) the booking page plus a booking table, with a DB exclusion or unique constraint against double-booking;
     - (S4) host event creation with Meet or Teams, and a confirmation email with .ics;
     - (S5) reschedule and cancel with `SEQUENCE` bumps and `CANCEL`;
     - (S6) CRM wiring: match the booker, move the deal to the meeting stage, and send reminders through Trigger.dev.
   - **[INFERENCE] With Cal.diy code: about 5 specs.** Porting `slots.ts` (264 lines, dayjs-based) and the .ics generator shrinks S2 and S4 by about half each. The stack mismatch (Next.js, tRPC, Prisma versus TanStack Start, oRPC, Drizzle) rules out embedding the app. MIT code can go into AGPL openlangen if the MIT notice is kept.
