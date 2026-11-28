# makelead.io

Checked 2026-11-25. Makelead is a French SaaS for LinkedIn and X prospecting with AI-written posts. It has an "AI setter" that replies to prospects until they book a meeting. Email sending is a secondary channel, available only on the top plan. One sole trader runs it from Montrouge, France ([mentions légales](https://makelead.io/mentions-legales)).

Sources read: [home](https://makelead.io/), [/en](https://makelead.io/en), [pricing FR](https://makelead.io/prix), [pricing EN](https://makelead.io/en/pricing), [LinkedIn](https://makelead.io/fonctionnalites/prospection-linkedin), [cold email](https://makelead.io/fonctionnalites/cold-email), [cold email IA](https://makelead.io/cold-email-ia), [inbox/setter](https://makelead.io/fonctionnalites/inbox-setter-ia), [setter IA](https://makelead.io/setter-ia), [intent agent](https://makelead.io/agent-signaux-intention), [X](https://makelead.io/prospection-x), [integrations](https://makelead.io/integrations), [MCP](https://makelead.io/mcp), [cas clients](https://makelead.io/cas-clients), [ban post](https://makelead.io/blog/se-faire-bannir-linkedin), [agency page](https://makelead.io/agence-generation-de-leads), [CGV](https://makelead.io/cgv), [privacy](https://makelead.io/privacy).

Unreachable: Trustpilot ([.com](https://www.trustpilot.com/review/makelead.io) returned HTTP 403, with and without `?languages=all`; fr.trustpilot.com returned an empty page). `/cgu`, `/confidentialite` and `/blog/cloud-ou-extension` returned 404, and the sitemap lists no cloud-vs-extension post URL. The privacy policy lives at `/privacy`, and the CGV replace the CGU. I did not read `/legal/dpa` or the `/pour/*` persona pages.

## 1. Pricing

From the [FR pricing page](https://makelead.io/prix). Prices exclude tax; the seller isn't VAT-registered (art. 293 B CGI).

| | Starter | Growth | Business |
|---|---|---|---|
| Monthly | €49 | €99 | €169 |
| Annual (per month) | €34.33 (€412/yr) | €69.33 (€832/yr) | €118.33 (€1,420/yr) |
| Prospects contacted/mo | 400 | 600 | 800 |
| LinkedIn invitations/mo | 400 | 600 | 800 |
| Prospects scraped/mo | 300 | 600 | 800 |
| Concurrent AI agents | 2 | 3 | 5 |
| Posts/mo (LinkedIn + X) | 45 | 70 | 110 |
| Intent-signal ("warm") prospects | ✗ | ✓ | ✓ |
| AI messages + AI setter | ✗ | ✓ | ✓ |
| X prospecting (50 follows / 30 DMs per day) | ✗ | ✓ | ✓ |
| Email prospecting | ✗ | ✗ | ✓ |
| Work emails found/mo | ✗ | ✗ | 500 |
| Claude/MCP morning brief | ✗ | ✗ | ✓ |
| Weekly coaching | ✗ | ✗ | ✓ |

- **Billing:** monthly; quarterly at −15%; annual at −30%, "nearly 4 months off" ([prix](https://makelead.io/prix)). No commitment; cancel in one click ([prix](https://makelead.io/prix), [CGV §6–7](https://makelead.io/cgv)).
- **USD prices:** $54, $109 and $186 a month; $38, $76 and $130 a month billed annually ([EN pricing](https://makelead.io/en/pricing)). The [CGV](https://makelead.io/cgv) say the charge is made in EUR or USD, whichever was displayed.
- **Team plan:** priced per sales rep. Channels are LinkedIn, X, Email and WhatsApp. Work-email tiers are 0, 500, 2,000 or 5,000 a month. The page shows an example of 3 reps on LinkedIn at €240.30 after a 10% team discount, plus €25 for 500 emails: €265.30 a month. Teams get −10% from 3 reps and −20% from 6. Ordering goes through the contact form ([prix](https://makelead.io/prix)).
- **Trial:** a card is required. The trial lasts 3 days, costs €1, isn't deducted from the subscription, and is limited to one per account. It's monthly plans only, and the plan then renews automatically ([CGV §3](https://makelead.io/cgv)). Prepaid cards are refused ([CGV §4](https://makelead.io/cgv)).
- **Extra:** more work emails and extra seats, via the Team plan ([prix](https://makelead.io/prix)). Elsewhere the site says Makelead costs "39 à 169 € par mois" ([agency page](https://makelead.io/agence-generation-de-leads)), which conflicts with the €49 Starter price. [INFERENCE] €39 is probably a stale price or a quarterly-rate figure.

## 2. Features

### Prospect finding and data sources
- Sources: LinkedIn search, people who react to or comment on a post, CSV import, and the intent-signals agent ([agency page](https://makelead.io/agence-generation-de-leads)).
- The homepage lists the data sources as LinkedIn, X, Meta, official registries and company websites ([home](https://makelead.io/)).
- Work emails come from third-party enrichment providers: Icypeas, Prospeo and Emelia ([mentions légales §9](https://makelead.io/mentions-legales)). An MCP import pulls up to 250 profiles per import from LinkedIn and 100 from X ([MCP](https://makelead.io/mcp)).

### Intent signals
The [intent agent page](https://makelead.io/agent-signaux-intention) lists five sources:
- reactions and comments on posts that match your keywords (up to 10 keywords, last 7 days);
- reactions and comments on up to 5 expert profiles;
- reactions and comments on up to 5 competitor-founder profiles (company pages don't work);
- engagement with your own posts;
- a LinkedIn search the AI builds from one sentence.

The agent adds 10, 20 or 30 prospects a day, between 8:00 and midnight. The ICP filter reads only job title and location.

It explicitly does **not** read job changes, funding rounds, profile visitors, company-page followers or website visitors ([same page](https://makelead.io/agent-signaux-intention)). Pages disagree on plan availability: the pricing table puts "warm prospects" on Growth and up, while the agent page says it's "inclus dès 49€".

### LinkedIn automation
- **How it works:** "Les fonctions de messagerie et de prospection LinkedIn s'appuient sur un prestataire d'intégration tiers (Unipile)." Some optional features relay session data that the user supplies through the browser extension; that data is encrypted at rest ([mentions légales §7](https://makelead.io/mentions-legales)). The privacy policy says the Chrome extension reads post stats and the first message of received LinkedIn DMs, and "ne stocke aucun mot de passe ni cookie de session" ([privacy §3](https://makelead.io/privacy)). The legal notice also lists "cookies de session de comptes tiers (chiffrés)" among the data collected ([mentions légales §9](https://makelead.io/mentions-legales)).
  - [INFERENCE] This is cloud automation through Unipile's hosted LinkedIn sessions. Their own blog calls that the riskiest setup: simultaneous logins from distant locations are "le signal le plus brutal, et le plus fréquent chez ceux qui utilisent un outil cloud" ([ban post](https://makelead.io/blog/se-faire-bannir-linkedin)).
- **Limits:** a new account starts at 10 invitations a day and ramps over 3 weeks, capped at 80 a day and 200 per rolling 7 days ([prix FAQ](https://makelead.io/prix)). Users can't raise the cap. Pacing is variable, sending pauses 24 hours after a LinkedIn refusal, and nothing goes out at night ([ban post](https://makelead.io/blog/se-faire-bannir-linkedin)).
- **Sequence:** invitation, message, then up to 2 follow-ups; any reply stops it ([prix](https://makelead.io/prix)).

### Email
- It sends from the user's own Gmail, Outlook or IMAP mailbox. There are no extra domains or inbox rotation ([cold email IA](https://makelead.io/cold-email-ia)).
- Caps: 40 mails a day maximum, ramping over 28 days from 5 a day. Sending is spread between 8:00 and 19:00, an opt-out line is on by default, and a sequence holds up to 3 follow-ups ([cold email IA](https://makelead.io/cold-email-ia)).
- Their own words: "Si tu veux envoyer 2 000 mails par jour, ce n'est pas l'outil qu'il te faut" ([cold email IA](https://makelead.io/cold-email-ia)). The page mentions no warm-up network, no deliverability tests and no DNS/SPF/DKIM checks.
- Email is on the Business plan only, at €169 ([cold email IA](https://makelead.io/cold-email-ia)).

### X
- Sources: likers of a post, followers of an account, or a bio keyword search. The flow is follow, then a DM after a delay, then up to 2 follow-ups ([prospection-x](https://makelead.io/prospection-x)).
- X actions run through the third-party GetXAPI ([mentions légales §7](https://makelead.io/mentions-legales)).
- The caps contradict each other on the same page: "400 follows / 100 DM par jour maximum" in one section, and "50 follows et 30 DM par jour" in the FAQ ([prospection-x](https://makelead.io/prospection-x)). The pricing page says 50 and 30 ([prix](https://makelead.io/prix)).

### AI setter
- **Autonomy:** it sends replies itself, with no per-message approval required. It replies in the user's name, in French or English, and offers the booking link when the prospect asks or shows clear interest. It marks a meeting booked when the prospect confirms a slot, then emails the user ([setter-ia](https://makelead.io/setter-ia)). The inbox UI shows "Tu valides, tu modifies ou tu le laisses faire" ([inbox page](https://makelead.io/fonctionnalites/inbox-setter-ia)).
- **Hands back to the user** when:
  - a question falls outside the described offer;
  - the prospect makes a counter-offer;
  - salary comes up;
  - the prospect asks whether they're talking to an AI;
  - there's no result after 8 exchanges.

  It stops on a conversation once the user replies there ([setter-ia](https://makelead.io/setter-ia)).
- **Guardrails:** it answers only from the user's offer text (100 characters minimum). The only links it sends are the booking link and one video. "Chaque message passe des contrôles automatiques… un message qui ne les passe pas est réécrit." It sends at most 100 replies a day per account, only during online hours ([setter-ia](https://makelead.io/setter-ia)). On email it replies no sooner than 10 minutes later, in business hours ([cold email IA](https://makelead.io/cold-email-ia)).
- The setter is on Growth and Business ([setter-ia](https://makelead.io/setter-ia)).

### Content generation
- Plans include 45, 70 or 110 posts a month ([prix](https://makelead.io/prix)). Users review, edit and schedule every post; "Rien ne part sans ton accord" ([prix FAQ](https://makelead.io/prix)).
- Content is generated by Anthropic Claude behind a proprietary prompt layer ([mentions légales §6](https://makelead.io/mentions-legales)). Makelead says the generator draws on "200 000 posts viraux B2B" ([home](https://makelead.io/)). That base is built from public LinkedIn/X posts scraped under legitimate interest ([privacy §4](https://makelead.io/privacy)).

### CRM, pipeline and analytics
- There's a unified inbox for LinkedIn, email and X with per-prospect statuses ([inbox page](https://makelead.io/fonctionnalites/inbox-setter-ia)). The funnel runs contacted → accepted → replies → meetings → signed clients, broken down by source, with export ([home](https://makelead.io/)).
- No deals, pipeline stages, companies object or tasks are described anywhere. CRM sync goes to HubSpot ([integrations](https://makelead.io/integrations)).

### Integrations, API and MCP
- **Native:** HubSpot only. It creates or finds the contact, then adds notes for accepted invites and replies ([integrations](https://makelead.io/integrations)).
- **Webhooks** fire 3 events: `prospect.invitation_acceptee`, `prospect.reponse_recue` and `post.publie`. The "6,000+ apps" claim comes from n8n, Zapier and Make on top of those webhooks ([integrations](https://makelead.io/integrations)).
- **REST API:** stats, prospects, campaigns, two-step campaign creation, projects and post drafts, using `mk_` bearer keys ([integrations](https://makelead.io/integrations)).
- **MCP server** at `https://makelead.io/api/mcp` with 16 tools. Writes are two-step and need explicit approval, and `reply_to_prospect` is Business only ([MCP](https://makelead.io/mcp)).

### Team and multi-account
- The Team plan is priced per rep, with "un agent, des campagnes et un setter pour chaque commercial" ([prix](https://makelead.io/prix)). The customer quote: "on pilote les campagnes LinkedIn de toute l'équipe au même endroit" ([home](https://makelead.io/)).
- The site doesn't mention client workspaces or agency white-label.

## 3. Market

- **Language:** French first. An English site exists at [/en](https://makelead.io/en), and the sitemap's x-default points to it ([sitemap](https://makelead.io/sitemap.xml)). English testimonials are marked "translated from French" ([EN pricing](https://makelead.io/en/pricing)).
- **Geography:** France. Demo copy targets "fondateurs d'agence en France" ([home](https://makelead.io/)).
- **Personas:** founders, consultants, SDRs, recruiters, marketers and content creators ([home](https://makelead.io/)). The privacy policy still describes the product as a tool "qui aide les freelances créatifs" ([privacy §1](https://makelead.io/privacy)). The legal notice targets "indépendants, fondateurs et petites équipes commerciales" ([mentions légales §4](https://makelead.io/mentions-legales)).
- **Usage numbers:**
  - 7,732 invitations sent by users, 35% accepted and 2,113 replies, "au 13 novembre 2026" ([home](https://makelead.io/));
  - a benchmark of 2,199 invitations ([ban post](https://makelead.io/blog/se-faire-bannir-linkedin));
  - a study of 4,086 invitations across 25 accounts (same source).
  - [INFERENCE] These numbers point to a small active user base.
- **Reviews:** the homepage shows 4.5 on Trustpilot ([home](https://makelead.io/)). A search snippet shows 11 reviews and a 4-star rating ([Trustpilot via search](https://www.trustpilot.com/review/makelead.io)). I couldn't read complaints (HTTP 403).
- **Case studies:** 3 published, from Oryzon, North Island and VoxTrend. VoxTrend invited 609 small-business owners and got 20% acceptance and 17% replies ([cas clients](https://makelead.io/cas-clients)).
- **Company:** sole trader Gwenaël Chappey, SIRET 987 501 459 00018, Montrouge ([mentions légales](https://makelead.io/mentions-legales)). A directory lists it as created 17/11/2023, based in Paris, with 2–10 staff ([Les Pépites Tech](https://lespepitestech.com/startup-de-la-french-tech/makelead)). I found no funding information.

## 4. Weaknesses and risks in the sources

- **LinkedIn/X ToS:** all risk sits with the user. The user is "seul responsable… de leur conformité avec les conditions des plateformes". Makelead accepts no liability for suspensions or bans "quelle qu'en soit la cause, y compris si elle est liée… à l'utilisation du service", and total liability is capped at 12 months of fees ([mentions légales §7–8](https://makelead.io/mentions-legales)).
- **Third-party dependency:** LinkedIn actions run through Unipile and X actions through GetXAPI ([mentions légales §7](https://makelead.io/mentions-legales)). [INFERENCE] Makelead's own [ban post](https://makelead.io/blog/se-faire-bannir-linkedin) names this cloud setup as the highest-risk configuration.
- **Inconsistent docs:**
  - X caps read 400/100 and 50/30 on the same page ([prospection-x](https://makelead.io/prospection-x)).
  - The entry price appears as €39 and as €49 ([agency page](https://makelead.io/agence-generation-de-leads), [prix](https://makelead.io/prix)).
  - The intent agent is listed both from Starter and from Growth.
  - The privacy policy says no session cookie is stored, while the legal notice lists encrypted session cookies ([privacy](https://makelead.io/privacy), [mentions légales](https://makelead.io/mentions-legales)).
- **Email is thin:** Business plan only, 40 a day per mailbox, one mailbox implied, no warm-up described ([cold email IA](https://makelead.io/cold-email-ia)).
- **Shallow CRM:** HubSpot is the only native CRM. Webhooks cover 3 events. No pipeline or deal objects are described ([integrations](https://makelead.io/integrations)).
- **Data ownership:**
  - Users keep ownership of uploaded projects and published content ([mentions légales §5](https://makelead.io/mentions-legales)).
  - GDPR access and portability rights are listed ([§9](https://makelead.io/mentions-legales)), and the API reads prospects ([integrations](https://makelead.io/integrations)). I saw no bulk export of prospects or conversations described.
  - Accounts are anonymised after 24 months of inactivity ([§9](https://makelead.io/mentions-legales)).
- **GDPR:**
  - The data is hosted in the EU on Supabase, AWS Frankfurt, while Cloudflare, Anthropic, Resend and Formspree are US-based under SCCs ([mentions légales §3, §9](https://makelead.io/mentions-legales)).
  - Public posts and profiles are scraped under legitimate interest, with a removal form ([privacy §4](https://makelead.io/privacy)).
  - The privacy policy is stale and still describes a "freelances créatifs" posting tool ([privacy §1](https://makelead.io/privacy)).
  - It is unclear who acts as controller for prospect data scraped on the user's behalf. A DPA is referenced at `/legal/dpa`, but I didn't read it.
- **Bus factor:** the operator is a single sole trader, not a company ([CGV §1](https://makelead.io/cgv)).
- **Trial friction:** the €1 paid trial requires a card and renews automatically ([CGV §3](https://makelead.io/cgv)).

## 5. Their stated differentiation

- **All-in-one:** prospect finding, posts, multichannel and an AI that replies up to the meeting. Their comparison table, dated 18/10/2026, gives Makelead ✓ everywhere and only partial marks to lemlist, Waalaxy, Apollo, Clay and PhantomBuster ([home](https://makelead.io/)).
- **"200 000 posts viraux B2B"** as the basis for content and advice ([prix FAQ](https://makelead.io/prix)).
- **X as an untapped channel:** "Aucun ne touche à X" ([prospection-x](https://makelead.io/prospection-x)).
- **Safety:** hard caps that users can't raise ([ban post](https://makelead.io/blog/se-faire-bannir-linkedin), [prospection-x](https://makelead.io/prospection-x)).
- **Email from your own mailbox,** low volume, explicitly not competing with lemlist, Instantly or Smartlead ([cold email IA](https://makelead.io/cold-email-ia)).
- **Cheaper than a lead-gen agency:** €99 a month against €3,000 or more ([agency page](https://makelead.io/agence-generation-de-leads)).
- **"Outil français"** ([prospection-x](https://makelead.io/prospection-x)).
- **Responsive team:** customers say requested features get built ([home](https://makelead.io/)).

## Gaps vs openlangen (facts only)

- Makelead's email sending is Business-only (€169/mo, about $186), capped at 40 mails a day per mailbox, with no warm-up described ([cold email IA](https://makelead.io/cold-email-ia)).
- The site describes no deals, pipeline stages or company records; HubSpot is its only native CRM ([integrations](https://makelead.io/integrations)).
- The AI setter sends replies without per-message approval, within guardrails ([setter-ia](https://makelead.io/setter-ia)).
- The product is closed source and run by one sole trader. Data is in the EU on Supabase and AWS Frankfurt; there's no self-host option ([mentions légales](https://makelead.io/mentions-legales)).
- LinkedIn and X automation depends on Unipile and GetXAPI; the user carries all ToS risk ([mentions légales §7](https://makelead.io/mentions-legales)).
- Pricing is per user or seat, with tiered quotas on prospects, posts and emails; teams pay per rep ([prix](https://makelead.io/prix)).
- The product is French first; the English site carries translated testimonials ([EN pricing](https://makelead.io/en/pricing)).
- Makelead has LinkedIn, X and post generation, which openlangen's described scope (cold email plus CRM plus agent) doesn't include ([prix](https://makelead.io/prix)).
- It already ships an MCP server and a REST API ([MCP](https://makelead.io/mcp)).
