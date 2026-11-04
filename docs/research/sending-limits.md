# Sending limits, bulk-sender rules and deliverability risk

Research for user-set sending limits with plain-language risk copy. Primary sources only unless marked.

## Answers (2026-11-03)

1. **Google Workspace (Gmail).** Per user per day: 2,000 messages (1,500 for mail merge). Trial accounts: 500 messages per day and 500 external unique recipients per day. External recipients: 3,000 per day, and 2,000 external *unique* recipients per day. Recipients per message: 2,000 in total with at most 500 external, or 500 when sending through the Gmail API. The daily limits apply over a rolling 24 hours. Source: [Workspace sending limits](https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace).
2. **Gmail API.** `users.messages.send` costs **100 quota units**. The per-user cap is **6,000 units per minute per project**, so about 60 sends per minute per user. The per-project cap is 1,200,000 units per minute. There is also a 500-recipient limit per message. ([Gmail API quota](https://developers.google.com/workspace/gmail/api/reference/quota)). The API quota is far higher than the 2,000-per-day mailbox limit, so the mailbox limit is the one that binds.
3. **Exchange Online.** Recipient rate limit: **10,000 recipients per day** per mailbox. Message rate limit: **30 messages per minute**. Recipients per message: up to 1,000 (customizable). Source: [Exchange Online limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits#sending-limits). Tenant-wide external cap (TERRL): `500×licenses^0.7+9500`, which is 10,000 per day for 1 license. New tenants get **10%** of that for their first 30 days and **25%** for days 31–60. Trial tenants are capped at 500 per day, but Learn says 5,000 (the two sources conflict). Mail from `onmicrosoft.com` is capped at 100 external recipients per day. Source: [TERRL blog](https://techcommunity.microsoft.com/blog/exchange/introducing-exchange-online-tenant-outbound-email-limits/4372797).
4. **Bulk-sender rules.** Gmail treats you as a bulk sender at ~5,000 messages per day to personal Gmail accounts, counted per primary domain, and the status is permanent. Bulk senders need SPF, DKIM and DMARC (p=none or stricter, aligned). They must offer RFC 8058 one-click unsubscribe for marketing mail and keep the spam rate below 0.1%, never reaching 0.3% ([guidelines](https://support.google.com/mail/answer/81126), [FAQ](https://support.google.com/mail/answer/14229414)). Yahoo has the same rules: SPF, DKIM and DMARC, one-click unsubscribe, unsubscribes honored within 2 days, and spam below 0.3% ([Yahoo](https://senders.yahooinc.com/best-practices/)). Outlook.com: domains sending more than 5,000 per day must pass SPF and DKIM and publish DMARC at p=none or stricter. Since 2025-05-05, failing mail is rejected with `550 5.7.515` ([MS blog](https://techcommunity.microsoft.com/blog/microsoftdefenderforoffice365blog/strengthening-email-ecosystem-outlook%E2%80%99s-new-requirements-for-high%E2%80%90volume-senders/4399730)).
5. **Vendor guidance.** Instantly: 30–50 per day per mailbox, 3–5 mailboxes per domain, warm up for at least 2 weeks. Smartlead: 40–50 per day *including warmup*, ramping 5–10, then 10–20, then 30–50 over 21 days, with 10–15 minutes between sends. lemlist: start at 10–15 per day, add 5 per week, cap at 25–30 per day, and keep the total at 50 per day or less; a new domain should stay under 100 per day across all its mailboxes. Apollo: start at 50 per day; its recommended limits are 50–100 per day and 10–20 per hour, with warmup at 10–40 per day for at least 2 weeks. Citations are in §5.
6. **What happens when limits are exceeded.**
   - **Gmail:** the user cannot send for up to 24 hours, the account may be suspended, and accounts that spam can be permanently restricted. Separately, delivery may be rate-limited with code 4.7.28.
   - **Microsoft:** the user is put on the *Restricted entities* list. They receive `550 5.1.8` and only an admin can unblock them. If the tenant exceeds its TERRL, external mail is blocked with `550 5.7.233`.
   - **Google Postmaster Tools:** domain reputation is rated Bad, Low, Medium or High. At "Bad", mail is "almost always marked as spam or rejected". Above a 0.3% spam rate, a sender cannot get mitigation help until the rate stays below 0.3% for 7 consecutive days.
   - Suggested risk copy is in §6.

---

## 1. Google Workspace Gmail limits

Source: [Gmail sending limits in Google Workspace](https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace) (redirect target of `support.google.com/a/answer/166852`, last updated 2026-10-26).

| Limit | Value |
|---|---|
| Messages per day, per user | 2,000; 1,500 for mail merge; **500 for trial accounts** |
| Total recipients per day | 10,000; 1,500 for mail merge |
| External recipients per day (outside primary domain) | 3,000 |
| Unique recipients per day | 3,000; **2,000 external**; **500 external for trial** |
| Recipients per message | 2,000 total (max **500 external**) |
| Recipients per message via Gmail API | 500 |
| Recipients per message via SMTP (POP/IMAP users) | 100 |

- Limits apply over a rolling 24-hour window, and Google can change them without notice. Mail sent from aliases, by delegates and by the vacation responder all counts toward the limits (same page).
- Trial accounts: the limits do not rise during the trial. After conversion they rise once the domain has paid a cumulative US$100, which can take up to 75 days (same page).
- Gmail recognizes mail to other Workspace domains (MX = google.com) as Google-hosted and counts it toward per-domain and per-IP sending quotas ([sender guidelines](https://support.google.com/mail/answer/81126)).

## 2. Gmail API quota

Source: [Gmail API usage limits](https://developers.google.com/workspace/gmail/api/reference/quota).

- `messages.send` = **100 units**. `drafts.send` = 100. `messages.get` = 20, or 60 when the format is full or raw.
- Per user per project: **6,000 units per minute**, which allows about 60 `messages.send` calls per minute per user. Per project: 1,200,000 units per minute.
- Daily billing threshold: 80,000,000 units per day per project. Google says charges above this threshold are planned for later in 2026, with at least 90 days' notice.
- Cloud projects that used the API between Nov 2025 and Apr 2026 keep their earlier quotas. **Unverified:** what those earlier values were. The page does not list them.
- On 429 or quota errors, use truncated exponential backoff (same page).
- Product implication: API quota will not be the bottleneck. The Workspace limits in §1 and reputation in §6 will be. [INFERENCE] Sends routed through Composio's Gmail toolkit use the same Gmail API and are subject to the same per-user mailbox limits.

## 3. Microsoft 365 / Exchange Online limits

Source: [Exchange Online limits → Sending limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits#sending-limits) (updated 2026-10-19). The same values apply to every Business and Enterprise SKU.

| Limit | Value | Behavior when exceeded |
|---|---|---|
| Recipient rate limit (per mailbox) | **10,000 recipients per day** (rolling 24 h) | The mailbox cannot send until the 24 h count drops below the limit |
| Recipients per message | Customizable 1–1,000 | — |
| Message rate limit | **30 messages per minute** | Excess is throttled into later minutes. Microsoft says this "will typically not block the sender's account" |
| Tenant External Recipient Rate Limit (TERRL) | Per tenant, depends on license count | External mail is blocked with NDR `550 5.7.233` (`5.7.232` for trial tenants) |
| `*.onmicrosoft.com` sender domain | 100 external recipients per day per org | NDR `550 5.7.236` |

**TERRL** ([Exchange Team blog, updated 2026-08-13](https://techcommunity.microsoft.com/blog/exchange/introducing-exchange-online-tenant-outbound-email-limits/4372797)):
- Formula: `500 × (non-trial email licenses^0.7) + 9500` per day. That gives 1 license → 10,000, 10 → 12,006 and 25 → 14,259.
- **New tenants:** less than 31 days old → **10%** of the calculated quota. 31–60 days → **25%**. More than 60 days → 100%. [INFERENCE] A new single-seat tenant can therefore send to about 1,000 external recipients per day in month 1 and about 2,500 per day in month 2.
- **Trial tenants:** the blog says "Limited to 500 total external recipients per day". The Learn page still says "capped at 5,000". **Unverified:** which figure is enforced today. The blog is newer (the change rolls out from 2026-09-14). A product should assume 500.
- The TERRL counts every send, not unique recipients: 1,000 sends to one address count as 1,000 (blog FAQ).
- A separate 2,000-per-day *per-mailbox* external limit (MERRL) was **canceled indefinitely** on 2026-01-06 ([blog](https://techcommunity.microsoft.com/blog/exchange/exchange-online-canceling-the-mailbox-external-recipient-rate-limit/4483498)).

Microsoft states that bulk email through Exchange Online "isn't a supported use of the service, and is permitted only on a 'best-effort' basis". It also enforces **undisclosed** limits on spam volume and total outbound volume, and blocks accounts that exceed them ([outbound spam protection](https://learn.microsoft.com/en-us/defender-office-365/outbound-spam-protection-about)).

## 4. Bulk-sender requirements

### Google (personal Gmail recipients only)
Sources: [Email sender guidelines](https://support.google.com/mail/answer/81126) and the [FAQ](https://support.google.com/mail/answer/14229414).
- **Threshold:** a bulk sender sends "close to 5,000 messages or more to personal Gmail accounts within a 24-hour period". All mail from the same **primary domain** counts, subdomains included. Once a domain is classified as a bulk sender, it stays classified permanently (FAQ).
- **Scope:** the rules "don't apply to messages sent to Google Workspace accounts". They cover only @gmail.com and @googlemail.com recipients (FAQ). Workspace senders must still follow them when mailing personal Gmail accounts.
- **All senders:** SPF *or* DKIM, valid forward and reverse DNS (PTR), TLS, RFC 5322 formatting, spam rate below 0.3%.
- **Bulk senders:** SPF *and* DKIM, plus DMARC (p=none is allowed). The From: domain must align with SPF or DKIM. Marketing and subscribed mail needs **one-click unsubscribe** (`List-Unsubscribe-Post: List-Unsubscribe=One-Click` plus an HTTPS `List-Unsubscribe`, per [RFC 8058](https://www.rfc-editor.org/rfc/rfc8058.txt)) and a visible unsubscribe link in the body. Unsubscribes should be honored within 48 hours. `mailto:` alone does not meet the requirement (FAQ).
- **Spam rate:** keep it "below 0.10% and avoid ever reaching a spam rate of 0.30% or higher" (guidelines). Rates above 0.1% already hurt inbox placement. A sender above 0.3% cannot get mitigation help until the rate stays below 0.3% for 7 consecutive days (FAQ).
- **Enforcement:** since Nov 2025 Gmail has been "ramping up its enforcement". Failing authentication, PTR or TLS leads to temporary (4.7.2x/4.7.3x) or permanent (5.7.2x/5.7.30) rejections, or to the spam folder (FAQ).

### Yahoo
Source: [Yahoo Sender Hub best practices](https://senders.yahooinc.com/best-practices/).
- **All senders:** SPF or DKIM, spam rate below 0.3%, valid forward and reverse DNS, compliance with RFC 5321 and 5322.
- **Bulk senders:** SPF and DKIM, plus DMARC at p=none or stricter that passes and aligns (relaxed alignment is fine). One-click unsubscribe is required: the RFC 8058 POST method is "highly recommended" and `mailto` is "acceptable". A visible unsubscribe link is required and unsubscribes must be honored within 2 days. Spam rate below 0.3%.
- **Unverified:** Yahoo's numeric bulk-sender threshold. The best-practices page gives no number. I did not open Yahoo's FAQ.

### Microsoft Outlook.com (consumer: outlook.com, hotmail.com, live.com)
Source: [Microsoft Defender blog, 2025-04-02, updated 2025-04-29](https://techcommunity.microsoft.com/blog/microsoftdefenderforoffice365blog/strengthening-email-ecosystem-outlook%E2%80%99s-new-requirements-for-high%E2%80%90volume-senders/4399730).
- Applies to domains sending **more than 5,000 emails per day**.
- **Required:** SPF pass, DKIM pass, and DMARC at p=none or stricter, aligned with SPF or DKIM.
- **Enforcement:** from 2025-05-05, non-compliant mail is **rejected** with `550 5.7.515 Access denied, sending domain … does not meet the required authentication level`. The earlier plan to route it to Junk was withdrawn. Adding the sender to Safe Senders does not bypass the check.
- **Recommended, not enforced:** a valid From or Reply-To, a working unsubscribe link, list hygiene and bounce removal, and transparent mailing practices. No spam-rate number is published.

## 5. Vendor daily-volume and warmup guidance

| Vendor | Daily volume per mailbox | Warmup / ramp | Source |
|---|---|---|---|
| **Instantly** | 30–50 emails per day per account. Max 3–5 accounts per domain. Use secondary domains for cold email | Warm up for at least 2 weeks (3 for AirMail), until the health score is above 90%. Default warmup: +1 per day up to 10 per day, 30% reply rate | [Cold email strategy](https://help.instantly.ai/en/articles/5975326-instantly-cold-email-strategy), [Ready for campaigns](https://help.instantly.ai/en/articles/13938078-when-your-email-account-is-ready-for-campaigns), [Warmup settings](https://help.instantly.ai/en/articles/7988514-warmup-settings) |
| **Smartlead** | 40–50 per day **total** (warmup plus outbound) in early stages. Leave 10–15 minutes between sends | Days 1–7: 5–10 per day. Days 7–14: 10–20 per day. Days 14–21: 30–50 per day. At least 14 days for new or cold mailboxes. Bounce rate above 3–5% is a cause of disconnection | [Disconnection reasons](https://helpcenter.smartlead.ai/en/articles/65-understanding-email-account-disconnection-reasons-in-smartlead) |
| **lemlist** | Start at 10–15 per day after warmup, add 5 per week, cap at 25–30 per day. Warmup plus campaigns at **50 per day or less** per mailbox. A domain under 1 month old stays under 100 per day across all its mailboxes | lemwarm ramps +1 per day for about 40 days, then holds at target for 14 days. No cold mail until the warmup score is 90 or higher. A mailbox paused more than 7 days must re-ramp (increment 3) | [Understand sending limits](https://help.lemlist.com/en/articles/4508367-understand-sending-limits-in-lemlist) |
| **Apollo** | Start at 50 per day. Recommended 50–100 per day, 10–20 per hour, 60–300 s between sends. Raise volume only with a reply rate of 5% or more | Progressive warmup: min 10, max 40 (cap 50) per day, 30% reply rate, at least 2 weeks. No sending until warmup finishes | [Sending limits](https://knowledge.apollo.io/hc/en-us/articles/4409233349005-Configure-Email-Sending-Limits), [Warmup](https://knowledge.apollo.io/hc/en-us/articles/26772718460045-Use-Email-Warmup-to-Improve-Deliverability) |

Notes:
- All four vendors converge on about **30–50 cold emails per mailbox per day**, at least 2 weeks of warmup before campaigns, and adding mailboxes to scale rather than raising per-mailbox limits. That is roughly 2–3% of Gmail's 2,000-per-day cap.
- Apollo's FAQ says Microsoft 365 allows "up to 5,000 emails/day". This contradicts Microsoft's own 10,000 recipients per day in §3. Use Microsoft's figure.
- Apollo writes that "the average person doesn't send more than 50 emails a day". That is Apollo's assertion; I found no provider source for it.

## 6. What happens when limits are exceeded or complaints rise

### Gmail / Google Workspace
- **Sending limit hit:** the user sees "You have reached a limit for sending email", "You reached a Gmail sending limit" or "You exceeded the maximum recipients". They "can't send new messages for up to 24 hours" but keep receiving mail. "If a user exceeds their sending limits, their account might be suspended". "User accounts that send spam might be permanently restricted from sending email" ([limits page](https://knowledge.workspace.google.com/admin/gmail/gmail-sending-limits-in-google-workspace)).
- **Delivery throttling** (per domain or IP, at the recipient side): `4.7.28`. Stop sending for at least 10 minutes, then resume on one connection. Sudden spikes, such as "immediately doubling previously sent volumes", can cause rate limiting or reputation drops ([guidelines](https://support.google.com/mail/answer/81126)).
- **Postmaster Tools domain reputation** ([dashboards](https://support.google.com/mail/answer/14668346)):
  - **High:** "rarely marked as spam".
  - **Medium:** "fair deliverability … except when there's a notable increase in spam".
  - **Low:** "likely to be marked as spam".
  - **Bad:** "almost always marked as spam or rejected".
  - Data covers only mail to personal Gmail accounts, updates within about 24 hours, and may be blank on low-volume days. [INFERENCE] Low-volume B2B cold senders will often see no data.

### Microsoft 365
- **Outbound limit exceeded**, whether service limits or outbound spam policy ([Restricted entities](https://learn.microsoft.com/en-us/defender-office-365/outbound-spam-restore-restricted-users)):
  - The user is blocked from sending but can still receive.
  - The user is added to **Restricted entities**, and every send bounces with `550 5.1.8 Access denied, bad outbound sender`.
  - An admin must unblock the user in Defender. Removal usually takes effect within 1 hour, at most 24 hours.
  - Microsoft treats exceeding the limits as an "indicator of a compromised account".
- **Undisclosed spam and volume thresholds:** both per-user and per-org thresholds exist ([outbound spam](https://learn.microsoft.com/en-us/defender-office-365/outbound-spam-protection-about)). Mail judged as spam goes out through the lower-reputation "high-risk delivery pool".
- **Tenant over its TERRL:** all external mail from the whole tenant is blocked (`550 5.7.233`) until the 24 h count falls below the limit (TERRL blog).

### Suggested plain-language risk copy (each line maps to a cited fact)
| User setting | Copy |
|---|---|
| Within vendor consensus (≤ ~50/day per mailbox, after ≥ 2 weeks of warmup) | "Typical for cold outreach. Instantly, Smartlead, lemlist and Apollo all recommend roughly this volume." (§5) |
| Above ~50–100/day per mailbox | "Above what major cold-email tools recommend. Higher volume raises the chance of spam-folder placement and of mailbox throttling." (§5; Apollo: "Higher sending limits can negatively affect deliverability") |
| Sudden jump (e.g. 2× yesterday) | "Google warns that suddenly doubling volume can trigger rate limits or reputation drops." (§6, guidelines) |
| Near the Gmail cap (2,000/day; 500 on trial) | "At Google's cap, this mailbox is blocked from sending for up to 24 hours. Repeated overages can suspend the account." (§1, §6) |
| Near the M365 cap (10,000 recipients/day, 30/min) or tenant TERRL | "Microsoft may block this user from sending until an admin unblocks them, and over the tenant limit it blocks external mail for everyone in the org." (§3, §6) |
| Spam rate > 0.1% / ≥ 0.3% | "Above 0.1%, Gmail inbox placement drops. At 0.3%, Google won't help you fix delivery until you stay below 0.3% for 7 days." (§4) |
| ≥ ~5,000/day to Gmail or Outlook.com from one domain | "Your domain is permanently a 'bulk sender' at Gmail. Mail without SPF+DKIM+DMARC is rejected by Outlook.com and throttled or rejected by Gmail." (§4) |
