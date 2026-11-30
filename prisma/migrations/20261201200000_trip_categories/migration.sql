-- Trip categories become rows the admin manages, instead of a fixed list in the database.
-- The four existing categories are kept with the same keys, so every stored package, link
-- and homepage setting keeps working.
CREATE TABLE "TripCategory" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TripCategory_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "TripCategory_key_key" ON "TripCategory"("key");

INSERT INTO "TripCategory" ("id", "key", "label", "position") VALUES
  ('cat_cultural', 'CULTURAL', 'Cultural', 0),
  ('cat_trekking', 'TREKKING', 'Trekking', 1),
  ('cat_wildlife', 'WILDLIFE', 'Wildlife', 2),
  ('cat_honeymoon', 'HONEYMOON', 'Honeymoon', 3);

ALTER TABLE "Itinerary" ALTER COLUMN "category" DROP DEFAULT;
ALTER TABLE "Itinerary" ALTER COLUMN "category" TYPE TEXT USING "category"::text;
ALTER TABLE "Itinerary" ALTER COLUMN "category" SET DEFAULT 'CULTURAL';
DROP TYPE "ItineraryCategory";

ALTER TABLE "Itinerary" ADD CONSTRAINT "Itinerary_category_fkey" FOREIGN KEY ("category") REFERENCES "TripCategory"("key") ON DELETE RESTRICT ON UPDATE CASCADE;
