# Mailboxes connect through openlangen's own Google and Microsoft apps

openlangen connects mailboxes itself, through its own apps:
- **Gmail:** the Gmail API, with a Google app that each customer's Workspace admin marks as trusted. A workspace may bring its own Google app instead, and self-hosters create an internal one.
- **Microsoft 365:** Graph, with a publisher-verified app.

Composio stays for every other integration.

We rejected the blueprint's plan of connecting mail through Composio. Its terms ban transmitting "any other similar solicitation" (§4) and allow termination "without prior notice ... for any reason whatsoever" (§10), so one decision on Composio's side would disconnect every mailbox at once. Its per-call and per-event fees would also fall on us, because mailboxes are unlimited in the $69 plan.

Google's ban on Gmail access for "unsolicited commercial mail" applies to our app as it does to any other. Daily limits, the cap on new workspaces and bring-your-own-app keep that risk small. If Google acts, the fallback is Gmail over SMTP/IMAP with app passwords.
