-- Trip categories become rows the admin manages, instead of a fixed list in the database.
-- The four existing categories are kept with the same keys, so every stored package, link
-- and homepage setting keeps working.
--
-- Written to be safe to run again: an earlier attempt of this migration failed on a statement
-- near its end, and it is applied again from the start.
CREATE TABLE IF NOT EXISTS "TripCategory" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "TripCategory_key_key" ON "TripCategory"("key");

INSERT INTO "TripCategory" ("id", "key", "label", "position") VALUES
  ('cat_cultural', 'CULTURAL', 'Cultural', 0),
  ('cat_trekking', 'TREKKING', 'Trekking', 1),
  ('cat_wildlife', 'WILDLIFE', 'Wildlife', 2),
  ('cat_honeymoon', 'HONEYMOON', 'Honeymoon', 3)
ON CONFLICT ("key") DO NOTHING;

ALTER TABLE "Itinerary" ALTER COLUMN "category" DROP DEFAULT;
ALTER TABLE "Itinerary" ALTER COLUMN "category" TYPE TEXT USING "category"::text;
ALTER TABLE "Itinerary" ALTER COLUMN "category" SET DEFAULT 'CULTURAL';

-- The old "ItineraryCategory" type is left in place, unused. Dropping it fails while a leftover
-- copy of the old table from the database move (old_public."Itinerary") still uses it.

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'Itinerary_category_fkey') THEN
    ALTER TABLE "Itinerary" ADD CONSTRAINT "Itinerary_category_fkey" FOREIGN KEY ("category") REFERENCES "TripCategory"("key") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;
END $$;
