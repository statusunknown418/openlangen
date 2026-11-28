DROP INDEX "stage_pipeline_position_idx";--> statement-breakpoint
ALTER TABLE "stage" ALTER COLUMN "position" SET DATA TYPE text COLLATE "C" USING "position"::text;--> statement-breakpoint
-- Convert existing integer positions per pipeline into fractional-indexing keys (a0..az for 0..61, b00..bzz for 62..3905, c000..czzz for 3906+).
WITH ranked AS (
	SELECT
		"id",
		row_number() OVER (PARTITION BY "pipeline_id" ORDER BY "position"::integer ASC, "id" ASC) - 1 AS rank
	FROM "stage"
),
alphabet AS (
	SELECT '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'::text AS digits
)
UPDATE "stage"
SET "position" = CASE
	WHEN ranked.rank < 62 THEN
		'a' || substr(alphabet.digits, ranked.rank::int + 1, 1)
	WHEN ranked.rank < 3906 THEN
		'b' || substr(alphabet.digits, ((ranked.rank - 62) / 62)::int + 1, 1) || substr(alphabet.digits, ((ranked.rank - 62) % 62)::int + 1, 1)
	ELSE
		'c' || substr(alphabet.digits, (((ranked.rank - 3906) / 3844) % 62)::int + 1, 1) || substr(alphabet.digits, (((ranked.rank - 3906) / 62) % 62)::int + 1, 1) || substr(alphabet.digits, ((ranked.rank - 3906) % 62)::int + 1, 1)
END
FROM ranked, alphabet
WHERE "stage"."id" = ranked."id";--> statement-breakpoint
CREATE INDEX "stage_pipeline_position_idx" ON "stage" ("pipeline_id","position" COLLATE "C");
