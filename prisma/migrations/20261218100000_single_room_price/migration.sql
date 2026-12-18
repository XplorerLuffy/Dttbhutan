-- Optional single-room price per person for a package (US dollars, and its Ngultrum equivalent).
-- Nullable and additive: existing packages keep NULL and have no single supplement.
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "singlePriceUsd" DECIMAL(10,2);
ALTER TABLE "Itinerary" ADD COLUMN IF NOT EXISTS "singlePricePerPerson" DECIMAL(10,2);
