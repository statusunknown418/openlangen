# Polar bills the payer; openlangen keeps each workspace's credits

A workspace that pays for itself is a Polar team customer, and its admins manage the card. An agency user pays through their own Polar customer. Each customer holds exactly one subscription:
- a workspace: $69 plus overage;
- an agency: $69, plus a price per extra linked workspace, plus overage.

Credits live in openlangen's own ledger, one balance per workspace, granted when the payer's subscription renews. Only usage past a workspace's credits reaches Polar, tagged with the workspace, so an agency's bill is the sum of its workspaces' overage. We don't use Polar's credits benefit: it credits a customer rather than a workspace, and it resets whenever any subscription on the same meter starts or renews.

Billing rules:
- **Linking** takes effect at once. The agency is charged the prorated rest of its month, and the workspace's own subscription ends, with its unused days refunded.
- **No working payment:** a workspace without one for 7 days becomes read-only until someone pays.
- **Top-ups** are one-time checkouts. Automatic top-ups wait until openlangen is on a paid Polar plan, because Polar's off-session charges are in preview and limited to paid plans.
