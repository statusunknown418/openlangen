DROP INDEX "deal_workspace_stage_idx";--> statement-breakpoint
ALTER TABLE "deal" ADD COLUMN "position" text COLLATE "C";--> statement-breakpoint
-- Backfill existing deals per stage into fractional-indexing keys (a0..az for 0..61, b00..bzz for 62..3905, c000..czzz for 3906+).
WITH ranked AS (
	SELECT
		"id",
		row_number() OVER (PARTITION BY "stage_id" ORDER BY "created_at" ASC, "id" ASC) - 1 AS rank
	FROM "deal"
),
alphabet AS (
	SELECT '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'::text AS digits
)
UPDATE "deal"
SET "position" = CASE
	WHEN ranked.rank < 62 THEN
		'a' || substr(alphabet.digits, ranked.rank::int + 1, 1)
	WHEN ranked.rank < 3906 THEN
		'b' || substr(alphabet.digits, ((ranked.rank - 62) / 62)::int + 1, 1) || substr(alphabet.digits, ((ranked.rank - 62) % 62)::int + 1, 1)
	ELSE
		'c' || substr(alphabet.digits, (((ranked.rank - 3906) / 3844) % 62)::int + 1, 1) || substr(alphabet.digits, (((ranked.rank - 3906) / 62) % 62)::int + 1, 1) || substr(alphabet.digits, ((ranked.rank - 3906) % 62)::int + 1, 1)
END
FROM ranked, alphabet
WHERE "deal"."id" = ranked."id";--> statement-breakpoint
ALTER TABLE "deal" ALTER COLUMN "position" SET NOT NULL;--> statement-breakpoint
CREATE INDEX "deal_workspace_stage_position_idx" ON "deal" ("workspace_id","stage_id","position" COLLATE "C");
