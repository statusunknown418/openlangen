# Polar: payer ↔ workspace mapping

Research date: 2026-11-03. Primary sources only. "Source code" means `polarsource/polar` on `main` as of this date.

## Answers (2026-11-03)

1. **Multiple subscriptions.** This is an org-wide toggle at **Organization Settings → Subscriptions → Allow multiple subscriptions**, and it is off by default ([docs](https://polar.sh/docs/features/subscriptions/introduction.md), [model default](https://github.com/polarsource/polar/blob/main/server/polar/models/organization.py)). In the source code, its only effect is to skip the checkout check that raises `AlreadyActiveSubscriptionError`. That check looks at any billable subscription the customer has in the org, not just one product ([checkout/service.py](https://github.com/polarsource/polar/blob/main/server/polar/checkout/service.py)). So with the toggle on, one customer can hold N subscriptions to the same product. Each subscription grants its own benefits. Unverified: any portal-specific behaviour, because no doc describes one.
2. **Seats and quantity.** Polar has both **seat-based** pricing (people: invitations, claims, per-member benefits) and **unit-based** pricing (a quantity that isn't people; benefits granted once) ([seats](https://polar.sh/docs/features/seat-based-pricing.md), [units](https://polar.sh/docs/features/unit-based-pricing)). Unit-based pricing combines with a fixed base price, and metered prices can sit on top of both. Unit-based cannot be combined with seat-based. Unverified: whether a seat price can sit next to a fixed price, because the docs say "pick one per product" for the non-metered model. Quantity changes are prorated using the org's proration behaviour, or `proration_behavior` on a single call. Change them with `PATCH /v1/subscriptions/{id}` and `{"seats": n}` or `{"units": n}` ([manage](https://polar.sh/docs/features/subscriptions/manage.md), [API](https://polar.sh/docs/api-reference/2026-10/subscriptions/update-subscription.md)).
3. **Credits across subscriptions.** The balance is per **customer × meter**, so it is pooled across all of that customer's subscriptions. Every Credits-benefit grant and every cycle writes a `meter.credited` event for the customer, so two subscriptions crediting the same meter add up. ⚠️ The source code shows a hazard: on each benefit cycle, the meter for the **whole customer** is reset (`meter.reset`), and only units with `rollover=true` are carried forward. Two subscriptions on different renewal dates would therefore wipe each other's non-rollover credits and usage window mid-month ([meter_credit/service.py](https://github.com/polarsource/polar/blob/main/server/polar/benefit/strategies/meter_credit/service.py), [customer_meter/service.py](https://github.com/polarsource/polar/blob/main/server/polar/customer_meter/service.py)). [INFERENCE from code; not documented.] On rollover, usage draws non-rollover credits first, then rollover credits ([credits](https://polar.sh/docs/features/usage-based-billing/credits.md)).
4. **Customer types.** `individual` is the default. `team` turns on **members** (roles `owner`, `billing_manager`, `member`) and customer seats. A customer becomes a team on its first seat-based purchase, or by update. The change is one-way: individual → team only ([seats](https://polar.sh/docs/features/seat-based-pricing.md), [CLI ref](https://polar.sh/docs/integrate/cli/reference/customers)). Several people can use the portal through member sessions (`polar_mst_`). Owners and billing managers manage the team, and members get member-scoped access ([changelog](https://polar.sh/docs/changelog/recent)).
5. **Moving a subscription to another customer.** No. `SubscriptionUpdate` has no `customer_id` variant; the variants are base, seats, units, billing period, cancel, revoke, pause, resume and clear ([API](https://polar.sh/docs/api-reference/2026-10/subscriptions/update-subscription.md)). Unverified: a documented "change payer" procedure; a search of the full docs (`llms-full.txt`) found none. The practical path is to cancel and start a new checkout under the new customer. `current_billing_period_end` can then align the renewal date ([manage](https://polar.sh/docs/features/subscriptions/manage.md)).
6. **`experimental_organizationSync`.** The option is experimental and opt-in, and it is present in `@polar-sh/better-auth` 2.1.3 (latest on npm, published 2026-10-30). It mirrors each Better Auth org to a Polar **team customer** with `externalId = organization.id`. Members map to Polar members with `externalId = user.id`, and the org creator becomes the owner. An optional `syncSeats` setting sizes seat-based subscriptions from the roster. It runs **alongside** `createCustomerOnSignUp`, which still creates a personal customer with `externalId = user.id`. Org billing is only used when you pass `organizationId` explicitly. It does not migrate existing billing ([README](https://github.com/polarsource/polar-adapters/blob/main/packages/polar-betterauth/README.md), [npm](https://www.npmjs.com/package/@polar-sh/better-auth)).
7. **Usage metadata and per-subscription meters.** Yes for filtering and breakdown. Meter filters can match event metadata keys. `GET /v1/meters/{id}/quantities` and `GET /v1/events` accept `metadata` and customer filters. The dashboard events explorer has metadata filtering ([meters](https://polar.sh/docs/features/usage-based-billing/meters.md), [quantities API](https://polar.sh/docs/api-reference/2026-10/meters/get-meter-quantities.md), [events API](https://polar.sh/docs/api-reference/2026-10/events/list-events.md), [changelog](https://polar.sh/docs/changelog/recent)). There is no per-subscription scope: events carry a customer (and optionally a member), and balances are per customer × meter. Unverified: any `subscription_id` on events or meters; none appears in the API reference.
8. **Caps.** A metered price can have an optional cap: "The customer will be charged the cap amount if they exceed it, regardless of the usage" ([billing](https://polar.sh/docs/features/usage-based-billing/billing.md)). Nothing is blocked. Usage keeps being recorded and only the charge stops growing, so enforcing a hard stop is the app's job. To make overage impossible, ship credits with no metered price ("credits-only spending") ([credits](https://polar.sh/docs/features/usage-based-billing/credits.md)).

## Details

### 1. Allow multiple subscriptions
- The docs say: "By default, no — a customer can only have one active subscription per organization at a time… opt in under Organization Settings → Subscriptions by toggling on Allow multiple subscriptions." ([introduction](https://polar.sh/docs/features/subscriptions/introduction.md))
- In `checkout/service.py`, the uniqueness check returns early when `organization.allow_multiple_subscriptions` is set. It also returns early for one-time products and upgrades. Otherwise it queries `Subscription.billable` for this customer (or email) across **all products of the org**, and raises `AlreadyActiveSubscriptionError` if one exists. Nothing in that check is per product, so with the toggle on, N subscriptions to the same product are allowed.
- Benefits are granted per subscription to the customer (or to members, for seat products). For the credits interaction, see section 3.

### 2. Seat, unit and quantity pricing
- **Seat-based** pricing supports fixed-per-seat, graduated or volume tiers, with up to 1,000 seats per subscription. Benefits go to each member who claims a seat, and the billing manager does not receive them ([seat-based-pricing](https://polar.sh/docs/features/seat-based-pricing.md)).
- **Unit-based** pricing: "Add a fixed price alongside the unit-based one for a base fee plus a per-unit rate. Metered prices can sit on top of both." Limits: at most one unit-based price per product; it can't be combined with seat-based or pay-what-you-want pricing; the customer gets each benefit once regardless of quantity. The portal toggle "Enable subscription unit changes" is off by default ([unit-based-pricing](https://polar.sh/docs/features/unit-based-pricing)).
  - Agency fit: a $69 fixed price plus a graduated unit price ($0 for the first workspace, $20 for each extra), with quantity = number of client workspaces. Alternatively, units with graduated tiers alone: tier 1 at $69, then $20. [INFERENCE]
  - The $10 Credits benefit would be granted **once**, not per unit. That matches "one pooled balance".
- **Proration** has four behaviours: `invoice` (charge now), `prorate` (on the next invoice), `next_period` (scheduled as `pending_update`) and `reset` (preview, paid plans). The org default applies to portal changes, and the per-call `proration_behavior` overrides it ([proration](https://polar.sh/docs/features/subscriptions/proration.md)).
- **API**: `PATCH /v1/subscriptions/{id}` with `SubscriptionUpdateSeats {seats, proration_behavior}` or `SubscriptionUpdateUnits {units, proration_behavior}` ([update-subscription](https://polar.sh/docs/api-reference/2026-10/subscriptions/update-subscription.md)). Seat assignment uses `/v1/customer-seats` (assign, revoke, list, claim).

### 3. Credits mechanics (source-confirmed)
- `grant` writes a `meter.credited` event with `{meter_id, units, rollover, reason: "benefit"}` for the **customer**, then calls `update_customer_meter(customer, meter)`. Nothing records the subscription.
- `cycle`, which runs on each subscription renewal (or meter cycle):
  1. It computes `get_rollover_units(customer, meter)`.
  2. It emits `meter.reset` for the customer + meter, unless a reset already happened after this grant's `last_credited_at`.
  3. It re-credits the rollover units with `rollover: true`.
  4. It grants the benefit's units again.
- Consequence for many subscriptions on one customer: the reset is shared, and the guard only looks at this grant's timestamp. Subscription B renewing on the 17th would reset usage and drop subscription A's non-rollover credits granted on the 1st. [INFERENCE] Keep one subscription per payer, or align periods with `current_billing_period_end`.
- Manual credits (`POST /v1/customer-meters/credits`, API 2027-01, preview) take `rollover` (default `false`) and an idempotent `external_id`. They can be reversed within 7 days if unused ([credits](https://polar.sh/docs/features/usage-based-billing/credits.md)). A benefit's rollover setting change applies only to new grants ([benefits/credits](https://polar.sh/docs/features/benefits/credits.md)).
- A `past_due` subscription pauses the meter cycle: no invoicing, no reset, no credits ([billing](https://polar.sh/docs/features/usage-based-billing/billing.md)).

### 4. Customer types and members
- "On their first seat-based purchase, the customer is permanently upgraded to `type: "team"`, which enables members and team management." Roles are `owner`, `billing_manager` and `member`. Owners and billing managers manage seats and the subscription ([seat-based-pricing](https://polar.sh/docs/features/seat-based-pricing.md)).
- Upgrading a non-seat subscription to a seat product auto-promotes the customer to `team`. The reverse switch is not allowed ([manage](https://polar.sh/docs/features/subscriptions/manage.md)).
- The customers `--type` flag: "Can only be upgraded from 'individual' to 'team', never downgraded." A team customer's email is optional if an owner with an email is given ([CLI customers](https://polar.sh/docs/integrate/cli/reference/customers)).
- The changelog lists "Team Member Management (B2B)": "Member-specific benefit grants and portal access", "Team portal page with member list and management" and "Member sessions (`polar_mst_`)". Events gained `member_id` and `external_member_id` ([changelog](https://polar.sh/docs/changelog/recent)).

### 5. Changing payer
- The update schema allows no `customer_id`; `customer_id` appears only on the `Subscription` response.
- `external_id` cannot be changed (already known), so a customer can't be "re-pointed" at another user either.
- Practical options [INFERENCE]: cancel at period end, then start a new checkout under the new payer.

### 6. `@polar-sh/better-auth` organization sync (2.1.3)
- npm `latest` = 2.1.3, published 2026-10-30T08:40Z ([registry](https://registry.npmjs.org/@polar-sh/better-auth)). The 2.1.3 README documents `experimental_organizationSync` ([unpkg README](https://unpkg.com/@polar-sh/better-auth@2.1.3/README.md)).
- From the README: it needs Better Auth `organization()`, and startup fails without it. It needs Polar's member model enabled and token scopes `customers:*` and `members:*`. `syncSeats` additionally needs the `products:read`, `subscriptions:*` and `customer_seats:*` scopes.
- Mapping:

  | Better Auth | Polar |
  | --- | --- |
  | `organization.id` | team customer `externalId` |
  | creator `user.id` | owner member `externalId` |
  | `organization.name` | team customer `name` |

- Team customers have no email by default.
- Behaviour:
  - Orgs that existed before the option was enabled stay on the old metadata `referenceId` flow.
  - Deleting an org doesn't delete the Polar customer.
  - Writes across the two systems are not transactional.
  - Polar allows one owner; admins and extra creators map to `billing_manager`.
- Interaction with `createCustomerOnSignUp`: both are used together in the README example. Personal customers keep `externalId = user.id`. Org routes require explicit `organizationId` and verify membership. Portal and meter calls use a member-scoped session (`externalCustomerId = org.id`, `externalMemberId = user.id`).
- Fit for openlangen: this gives one Polar customer **per workspace**. That conflicts with "one payer pays many workspaces, one pooled balance" unless the agency is modelled as the org. [INFERENCE]

### 7. Per-workspace attribution
- Meter filter: "If you want to match on a metadata field, you can use the metadata key directly." The filter or aggregation can only be edited before events are processed or the meter has purchases ([meters](https://polar.sh/docs/features/usage-based-billing/meters.md)).
- `GET /v1/meters/{id}/quantities` takes `start_timestamp`, `end_timestamp`, `interval`, `timezone`, `customer_id`, `external_customer_id`, `customer_aggregation_function` and `metadata`. `GET /v1/events` takes `metadata`, `meter_id`, `customer_id`, `query`, among others.
- Each meter is global to the org. Its balance is per customer, and there is no subscription dimension. A meter filtered on `workspace_id = X` would give a per-workspace meter, but needs one meter per workspace; impractical. [INFERENCE]

### 8. Caps
- The quote under Answer 8 above comes from the "Add a metered price" section; caps also bound volume and graduated tiers ([billing](https://polar.sh/docs/features/usage-based-billing/billing.md)).
- No doc mentions blocking, webhooks or notifications on hitting the cap. Unverified: any cap-reached event; the docs and webhook list were searched.
