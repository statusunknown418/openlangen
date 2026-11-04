# Connecting Google and Microsoft mailboxes without Composio

Research on how openlangen can connect customer mailboxes directly (its own OAuth apps, or IMAP/SMTP) or through an email-API vendor. It uses primary sources only; anything not confirmed is marked "Unverified:".

## Answers (2026-11-03)

1. **Google scope classes.** **Sensitive:** `gmail.send`. **Restricted:** `gmail.readonly`, `gmail.modify`, `gmail.compose`, `gmail.metadata` and `https://mail.google.com/` ([Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes)). Sensitive scopes need brand verification plus a scope review (demo video, Limited Use, narrowest scope), which Google estimates at about 10 business days. Restricted scopes need the same review plus an **annual CASA security assessment** if the data reaches your servers; Google estimates about 6 weeks ([FAQ](https://support.google.com/cloud/answer/13463817)). Google's FAQ still calls the CASA levels "Tier 2 (free self-scan option) / Tier 3"; ADA now names them AL1/AL2 ([ADA](https://appdefensealliance.dev/casa/casa-tiering)). Google charges no fee. One authorized lab charges **$675–$855 for AL1** and **$5,400 for AL2**, with 1–4 weeks to the Letter of Validation (LoV) ([TAC Security](https://tacsecurity.com/google-casa-cloud-application-security-assessment/)). **Policy blocker:** Google does not allow Gmail scopes for "Applications that distribute spam or unsolicited commercial mail" ([Workspace API policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy)).
2. **Google without verification.** **Internal** user type: only members of the app owner's Workspace or Cloud Identity organization can use it. Internal apps need no verification and avoid the unverified-app screen and the 100-user cap ([exemptions](https://support.google.com/cloud/answer/13464323)). **Testing** status allows up to 100 test users, and their authorizations and refresh tokens expire after 7 days ([audience](https://support.google.com/cloud/answer/15549945), [OAuth2](https://developers.google.com/identity/protocols/oauth2#expiration)). **Unverified apps in production** are capped at "100 new users in total" ([unverified apps](https://support.google.com/cloud/answer/7454865)). Another exemption: a customer's Workspace admin can mark an unverified app as **Trusted**, and that is how Instantly and Smartlead connect Workspace mailboxes.
3. **Microsoft Graph.** Delegated `Mail.Send`, `Mail.Read` and `Mail.ReadWrite` all list **AdminConsentRequired: No** ([permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference)). Users can consent by default, but a tenant can limit consent to verified publishers, or require admin consent ([user consent](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent)). Where risk-based step-up consent is enabled, users can't consent to unverified multitenant apps registered after 2020-11-08. Publisher verification is free. It needs a verified Microsoft AI Cloud Partner Program (CPP) partner global account (PGA), with a Partner One ID, and a publisher domain other than onmicrosoft.com ([publisher verification](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview)). Microsoft 365 App Certification is an optional extra, not a required review.
4. **IMAP/SMTP with app passwords.** Google app passwords still exist in 2026, but they require 2-Step Verification, Google calls them "not recommended", and they may be unavailable for organization accounts ([app passwords](https://support.google.com/accounts/answer/185833)). Less secure apps were **turned off on 2025-03-14**, except for app passwords ([transition](https://support.google.com/a/answer/14114704)). Exchange Online: IMAP and POP Basic auth have been gone since **2022-10-01** ([Learn](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/deprecation-of-basic-authentication-exchange-online)). SMTP AUTH Basic is unchanged until **December 2026**, when it becomes disabled by default for existing tenants (admins can turn it back on). New tenants won't have it, and Microsoft will announce a final removal date in **H2 2027** ([Exchange blog, 2026-01-27](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)).
5. **Competitors.** **Instantly:** Workspace mailboxes connect through Instantly's own Google OAuth app, which the admin must mark Trusted; personal Gmail uses an app password; Microsoft uses OAuth only. **Smartlead:** both. Its shared "pre-verified Google OAuth app" needs admin allow-listing, Smart and Prime plans can bring their own Google or Azure app, Gmail can use an app password over SMTP, and Outlook uses OAuth. **lemlist:** its own Google OAuth app over the Gmail API ("Google-managed domains … must utilize the API rather than SMTP"), Microsoft OAuth (which may wait on admin approval), and IMAP/SMTP for other providers only. Citations are in §5.
6. **Email-API vendors.**
   - **Nylas** bans cold outreach: ToS §9 says "Send any unsolicited or unauthorized advertising, promotional materials, email, junk mail, spam, chain letters or other form of solicitation" ([terms](https://www.nylas.com/legal/terms/)). Each extra connected account costs $2.25 on Essentials, $2.00 on Pro monthly and $1.75 on Pro annual ([pricing](https://www.nylas.com/pricing/)). A shared Google app that has passed Tier 3 CASA is available only on Pro annual, through the Accelerator add-on at **$2,400/yr** ([shared app](https://developer.nylas.com/docs/provider-guides/google/shared-gcp-app/)).
   - **Unipile:** its Terms of Use contain **no spam or unsolicited-mail clause**. They require only lawful use, including "electronic communication laws", and ban "illegal, fraudulent, or abusive purposes" ([ToU](https://www.unipile.com/terms-of-use/)). Price: €49 a month for up to 10 accounts, then €5.00 down to €3.00 per account per month ([pricing](https://www.unipile.com/pricing-api/)). It uses Unipile's own Google OAuth credentials by default ([docs](https://developer.unipile.com/docs/google-oauth)). Unverified: whether Unipile's Google app has completed CASA.
   - **Aurinko:** its ToS also has **no spam clause**. However, it requires you to "comply with all applicable Third-Party rules, including those imposed by Google and Microsoft" ([terms](https://www.aurinko.io/terms/)), which brings in Google's ban above. Price: $1–$2 per account per month ([pricing](https://www.aurinko.io/pricing/)). There is no shared Google app, so you must bring your own ([FAQ](https://docs.aurinko.io/faq/does-aurinko-provide-a-shared-verified-google-oauth-application)).

**Bottom line.** A vendor does not remove Google's own rule against unsolicited commercial mail through Gmail scopes. The rule binds any Gmail-API path, including Nylas's or Unipile's shared apps. The paths that avoid both verification and the vendor are these:
- **Internal apps**, for self-hosters on their own Workspace.
- **Admin-Trusted apps**, which is what Instantly and Smartlead use.
- **App-password IMAP/SMTP** on Google. Microsoft has no such path: IMAP Basic auth is already gone, so reading replies needs OAuth.

---

## 1. Google scope classes and verification

From [Gmail API scopes](https://developers.google.com/workspace/gmail/api/auth/scopes):

| Scope | Class |
|---|---|
| `gmail.send` | Sensitive |
| `gmail.readonly`, `gmail.compose`, `gmail.modify`, `gmail.metadata`, `gmail.insert`, `gmail.settings.basic` | Restricted |
| `https://mail.google.com/` | Restricted ("only if your application needs to immediately and permanently delete") |
| `gmail.labels` | Non-sensitive |

- **Requirements for both classes** ([verification requirements](https://support.google.com/cloud/answer/13464321)):
  - Brand verification: home page, privacy policy, verified domain and branding.
  - The app type must be permitted, and you must submit a demo video.
  - Data use must follow Limited Use, and you must request the narrowest scopes.
  - Restricted scopes only: "an annual security assessment from a Google empanelled group of security assessors."
- **Review times** ([FAQ](https://support.google.com/cloud/answer/13463817)): brand verification takes 2–3 business days, sensitive scopes 10 business days, and restricted scopes 6 weeks. Google says "these estimates are not guaranteed." The developer page says restricted verification "can potentially take several weeks" ([restricted scope verification](https://developers.google.com/identity/protocols/oauth2/production-readiness/restricted-scope-verification)).
- **IMAP and SMTP over OAuth:** "because IMAP and SMTP usage requires using https://mail.google.com/, you will need to submit your app for the restricted scope verification" ([FAQ](https://support.google.com/cloud/answer/13463817)).
- **CASA** ([security assessment](https://support.google.com/cloud/answer/13465431), [annual recertification](https://support.google.com/cloud/answer/13463816)):
  - Based on OWASP ASVS. Passing earns a Letter of Validation (LoV).
  - Must be renewed "every 12 months … calculated from the effective date of the app's previous LOV". The renewal is "a comprehensive test of your app, regardless of any changes."
  - Levels: ADA now lists AL1 and AL2, both lab-tested, and says "All applications must be revalidated every year" ([ADA assurance levels](https://appdefensealliance.dev/casa/casa-tiering), updated 2026-06-27). Google's FAQ still uses Tier 2, with a "free tier 2 assessment" self-scan option, and Tier 3, done by a lab with read-only cloud access.
  - Cost: "Google does not charge the developer any fees… The cost … is agreed on between the developer and the assessor."
  - Example lab prices from TAC Security, an ADA-listed lab ([TAC](https://tacsecurity.com/google-casa-cloud-application-security-assessment/)):
    - AL1 Basic: **$675**, 2–3 weeks to LoV.
    - AL1 Premium: **$855**.
    - AL1 Enterprise (unlimited): **$4,500**.
    - AL2 Enterprise: **$5,400**, 2–4 weeks.
  - Unipile's docs quote "$500 by year" ([Unipile](https://developer.unipile.com/docs/google-oauth)). The list of authorized labs is on the [ADA site](https://appdefensealliance.dev/casa/casa-assessors).
- **Cold-email policy** ([Workspace API User Data and Developer Policy](https://developers.google.com/workspace/workspace-api-user-data-developer-policy)):
  - CRM and mail merge are approved Gmail use cases.
  - Disallowed: "Applications that use multiple accounts to abuse Google policies, bypass Gmail account limitations, circumvent filters and spam".
  - Also disallowed: "Applications that distribute spam or unsolicited commercial mail. For example, applications that send bulk commercial mail, such as customer relationship management, are approved as long as the user consented to receive emails."
  - This is a scope-review risk for a cold-outbound product, whoever owns the OAuth app.

## 2. Google without verification

- **Internal** ([exemptions](https://support.google.com/cloud/answer/13464323), [audience](https://support.google.com/cloud/answer/15549945)):
  - "The app is only used by people in your Google Workspace or Cloud Identity organization. The project must be owned by the organization".
  - "Your app will not be subject to the unverified app screen or the 100-user cap if it's designated as internal-only."
  - Gmail's restricted scopes "might require additional configuration by your organization's administrators."
  - Users outside the organization get the error `org_internal`.
  - This fits self-hosted openlangen: each operator creates an Internal app in its own Workspace.
- **Testing** ([audience](https://support.google.com/cloud/answer/15549945)):
  - "limited to up to 100 test users".
  - "Authorizations by a test user will expire seven days from the time of consent. If your OAuth client requests an `offline` access type … that token will also expire."
  - The same 7-day refresh-token expiry appears in [OAuth2 docs](https://developers.google.com/identity/protocols/oauth2#expiration).
- **Unverified apps in production:** "New user cap … 100 new users in total, after the app presents the unverified app screen" ([unverified apps](https://support.google.com/cloud/answer/7454865)). The "Personal Use" exemption covers apps with fewer than 100 users ([exemptions](https://support.google.com/cloud/answer/13464323)).
- **Admin-trusted apps** ([exemptions](https://support.google.com/cloud/answer/13464323)):
  - Verification is optional for these.
  - "An administrator can add a third-party app to the list of trusted apps in the Google Admin console… Users that don't already have the app can install it (whether the app is verified or not)."
  - Unverified: whether a Trusted unverified app is exempt from the 100-user cap across many customer domains. The page lists it as a verification exemption but does not mention the cap.

## 3. Microsoft Graph delegated mail permissions

- **Admin consent** ([permissions reference](https://learn.microsoft.com/en-us/graph/permissions-reference)): delegated `Mail.Read`, `Mail.ReadWrite` and `Mail.Send` all show `AdminConsentRequired: No`. The application-permission versions show `Yes`.
- **Tenant consent settings** ([configure user consent](https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/configure-user-consent)):
  - "By default, a user can consent to allow an app to access their mailbox".
  - Admins can disable user consent, or apply `microsoft-user-default-low`: "Allow limited user consent only for apps from verified publishers … and only for permissions that you classify as low impact."
  - lemlist documents a "Pending Microsoft Account Approval" state for tenants that require admin consent ([lemlist](http://help.lemlist.com/en/articles/12869309-resolve-email-connectivity-issues-on-lemlist)).
- **Unverified publishers** ([publisher verification](https://learn.microsoft.com/en-us/entra/identity-platform/publisher-verification-overview)): "if risk-based step-up consent is enabled, users can't consent to most newly registered multitenant apps that aren't publisher verified". This covers apps registered after 2020-11-08 that request more than basic sign-in.
- **Publisher verification requirements** (same page):
  - A Partner One ID for a verified Microsoft AI Cloud Partner Program account. It must be the partner global account (PGA), not a location ID.
  - The app is registered with an Entra work account in a tenant linked to the PGA.
  - A publisher domain is set. It must match the domain of the CPP verification email or be a DNS-verified custom domain, and cannot be `*.onmicrosoft.com`.
  - "Microsoft doesn't charge developers for publisher verification. No license is required."
  - Microsoft 365 Publisher Attestation and App Certification are "complementary programs". No source says they are required for Graph mail scopes.
- **Microsoft APIs Terms of Use:** Microsoft may use "filtering to stop spam" or limit API access ([API terms](https://learn.microsoft.com/en-us/legal/microsoft-apis/terms-of-use)).
- **Exchange Online:** "customers who need to send legitimate bulk commercial email … should use third-party providers" ([limits](https://learn.microsoft.com/en-us/office365/servicedescriptions/exchange-online-service-description/exchange-online-limits)).

## 4. IMAP/SMTP with app passwords

- **Google app passwords** ([help page](https://support.google.com/accounts/answer/185833)):
  - "App passwords aren't recommended and are unnecessary in most cases."
  - An app password is a 16-digit code and needs 2-Step Verification.
  - It may be unavailable if 2SV uses only security keys, if the account is "a work, school, or another organization account", or if Advanced Protection is on.
  - App passwords are revoked when the user changes their password.
- **Less secure apps are retired** ([transition to OAuth](https://support.google.com/a/answer/14114704), [Workspace blog](https://workspaceupdates.googleblog.com/2023/09/winding-down-google-sync-and-less-secure-apps-support.html)):
  - "Starting March 14, 2025, you and your users must use OAuth … You will no longer use a password for access (with the exception of app passwords)."
  - On that date "CalDAV, CardDAV, IMAP, SMTP, and POP will no longer work with legacy passwords."
- **Exchange Online:**
  - Basic auth was removed for EAS, POP, IMAP, EWS and others on 2022-10-01. "The deprecation of basic authentication also prevents the use of app passwords with apps that don't support two-step verification" ([Learn](https://learn.microsoft.com/en-us/exchange/clients-and-mobile-in-exchange-online/deprecation-of-basic-authentication-exchange-online)).
  - SMTP AUTH: the original plan was a gradual rollout from 2026-03-01 to 100% on 2026-04-30. That was revised on 2026-01-27 ([original post](https://techcommunity.microsoft.com/blog/exchange/exchange-online-to-retire-basic-auth-for-client-submission-smtp-auth/4114750)).
  - New timeline ([updated post](https://techcommunity.microsoft.com/blog/exchange/updated-exchange-online-smtp-auth-basic-authentication-deprecation-timeline/4489835)):
    - Unchanged until December 2026.
    - End of December 2026: disabled by default for existing tenants, and "Administrators will still be able to enable it."
    - Tenants created after December 2026: unavailable by default.
    - Final removal date: to be announced in the second half of 2027.
  - So on Microsoft 365, password-based IMAP for reading replies is already impossible.

## 5. How Instantly, Smartlead and lemlist connect mailboxes

| Tool | Google | Microsoft | Source |
|---|---|---|---|
| Instantly | **Workspace:** OAuth through Instantly's own Google app. The admin adds client ID `536726988839-…apps.googleusercontent.com` ("Instantly OAuth Email v1") as **Trusted** under API Controls. **Personal Gmail:** app password over IMAP/SMTP. | OAuth only: "Outlook accounts must be connected individually using the Microsoft connector with oAuth". SMTP AUTH must be enabled on the mailbox. | [connect](https://help.instantly.ai/en/articles/6222224-how-to-connect-your-email-accounts-to-instantly), [Google OAuth](https://help.instantly.ai/en/articles/6697278-how-to-connect-google-accounts-via-google-oauth-method), [app password](https://help.instantly.ai/en/articles/6502998-how-to-connect-google-accounts-to-instantly-via-app-password-method), [M365](https://help.instantly.ai/en/articles/6502917-how-to-connect-microsoft-365-accounts-to-instantly) |
| Smartlead | **Both.** "Smartlead's pre-verified Google OAuth app"; admin approval or allow-listing of the client ID is needed in most organizations. "Your Email Network" (Smart and Prime plans) brings your own Google Cloud or Azure OAuth app. Gmail over SMTP with an app password. | OAuth ("Smartlead Infrastructure" or your own Azure app). Authenticated SMTP and IMAP must be enabled. | [overview](https://helpcenter.smartlead.ai/en/articles/446-how-to-connect-your-mailbox-to-smartlead), [shared Google app](https://helpcenter.smartlead.ai/en/articles/18-gmailgoogle-oauth-1-click-authentication), [own app](https://helpcenter.smartlead.ai/en/articles/296-how-to-set-up-private-infrastructure-oauth-in-smartlead-for-google), [SMTP](https://helpcenter.smartlead.ai/en/articles/4-connect-gmail-with-smtp), [Outlook](https://helpcenter.smartlead.ai/en/articles/207-how-to-connect-outlook-email-account-via-oauth) |
| lemlist | Own OAuth app and the Gmail API: "For Google-managed domains, all email addresses must utilize the API rather than SMTP". | Own OAuth app; may be "Pending" until admin approval. IMAP/SMTP (password or app password) only for other providers. | [connect](https://help.lemlist.com/en/articles/4536030-connect-your-email-provider-to-lemlist), [issues](http://help.lemlist.com/en/articles/12869309-resolve-email-connectivity-issues-on-lemlist) |

Unverified: whether Instantly's and lemlist's Google apps have passed CASA. Their help pages don't say.

## 6. Email-API vendors

| Vendor | Cold-outreach clause | Per-mailbox price | Google app |
|---|---|---|---|
| **Nylas** | ToS §9 "General Prohibitions" (last updated 2025-06-23): "you agree not to … Send any unsolicited or unauthorized advertising, promotional materials, email, junk mail, spam, chain letters or other form of solicitation" ([terms](https://www.nylas.com/legal/terms/)). **This bans cold outreach**; the wording is the same as Composio's. | Free plan: 5 accounts. Essentials: $15/mo with 10 accounts, then +$2.25 each. Pro: $49/mo monthly or $43/mo annual, with 25 accounts, then +$2.00 (monthly) or +$1.75 (annual). Enterprise: custom ([pricing](https://www.nylas.com/pricing/)). | Bring your own, or the **Shared Google OAuth App**, which "has already passed Google's Tier 3 CASA assessment". It is available only through the Accelerator add-on at $2,400/yr, on Pro annual or Enterprise ([shared app](https://developer.nylas.com/docs/provider-guides/google/shared-gcp-app/)). |
| **Unipile** | No spam, unsolicited-mail or solicitation clause. §3: "Any use of the services for illegal, fraudulent, or abusive purposes is strictly prohibited"; "use the services in compliance with all applicable … laws, including but not limited to data protection, privacy, and electronic communication laws" ([ToU](https://www.unipile.com/terms-of-use/)). | Billed per connected account across all channels, with a minimum of €49/$55 a month that covers up to 10 accounts. Per account per month: 11–50 €5.00/$5.50, 51–200 €4.50/$5.00, 201–1K €4.00/$4.50, 1K–5K €3.50/$4.00, 5K+ €3.00/$3.50. Tier values come from the page's price script ([pricing](https://www.unipile.com/pricing-api/)). | "By default, your integration uses Unipile's OAuth credentials"; your own app is optional, for white-labeling ([docs](https://developer.unipile.com/docs/google-oauth)). Unverified: whether Unipile's app is verified for restricted scopes. The page doesn't say. |
| **Aurinko** (Yoxel) | No spam clause (ToS last updated 2022-08-11). §8: "You may not use the Services to facilitate illegal activities"; "You must comply with all applicable Third-Party rules, including those imposed by Google and Microsoft"; §7: "never allowed to use or transfer End User Content for advertising purposes" ([terms](https://www.aurinko.io/terms/)). | Unified API: $1 per account per month (under 1 GB transfer), $1.5 (under 5 GB), $2 (unlimited) ([pricing](https://www.aurinko.io/pricing/)). | **Bring your own**: "Aurinko chooses not to provide a shared verified Google Cloud OAuth application" ([FAQ](https://docs.aurinko.io/faq/does-aurinko-provide-a-shared-verified-google-oauth-application)). |

Unverified: no separate acceptable-use policy was found. These URLs returned 404: `nylas.com/acceptable-use-policy/`, `nylas.com/legal/acceptable-use-policy/` and `aurinko.io/acceptable-use-policy/`. The Unipile and Aurinko site footers link only to terms, privacy and legal notice.
