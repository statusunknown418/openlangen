-- Zero replication publication: full columns for app tables, ADR 0013 column lists for Better Auth's organization and member.
CREATE PUBLICATION zero_app FOR TABLE
	"pipeline",
	"stage",
	"deal",
	"label_override",
	"organization" ("id", "name", "slug", "logo", "default_currency"),
	"member" ("id", "organization_id", "user_id", "role");
