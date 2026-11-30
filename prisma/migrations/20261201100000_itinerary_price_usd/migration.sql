-- Optional USD price per person for a package, set in the admin. Nullable and
-- additive: existing packages keep NULL and show the converted Ngultrum price.
ALTER TABLE "Itinerary" ADD COLUMN "priceUsd" DECIMAL(10,2);
