import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { roomsFromCounts, roomsTotal, singleSupplement } from "../pricing";
import { itineraryAdminSchema } from "../validation";

describe("single supplement", () => {
  it("is the single price minus the shared price, never negative, and 0 with no single price", () => {
    assert.equal(singleSupplement(2100, 2700), 600);
    assert.equal(singleSupplement(2100, null), 0);
    assert.equal(singleSupplement(2100, undefined), 0);
    assert.equal(singleSupplement(2100, 1800), 0);
  });
});

describe("rooms total", () => {
  it("everyone pays the shared price when no room has one adult", () => {
    assert.equal(roomsTotal([{ adults: 2 }, { adults: 2 }], 1000, 600), 4000);
    assert.equal(roomsTotal([{ adults: 3 }], 1000, 600), 3000);
  });
  it("a room with one adult adds the supplement once", () => {
    assert.equal(roomsTotal([{ adults: 1 }], 1000, 600), 1600);
    assert.equal(roomsTotal([{ adults: 2 }, { adults: 1 }], 1000, 600), 3600);
    assert.equal(roomsTotal([{ adults: 1 }, { adults: 1 }], 1000, 600), 3200);
  });
  it("with no supplement it is simply price x travelers", () => assert.equal(roomsTotal([{ adults: 1 }, { adults: 2 }], 1000, 0), 3000));
  it("spreads a party over rooms by counts when no layout is known", () => {
    assert.deepEqual(roomsFromCounts(3, 2).map((r) => r.adults), [2, 1]);
    assert.equal(roomsTotal(roomsFromCounts(3, 2), 1000, 600), 3600);
    assert.equal(roomsTotal(roomsFromCounts(2, 1), 1000, 600), 2000);
  });
});

describe("single room price (admin)", () => {
  const base = { title: "Druk Path Trek", slug: "druk-path-trek", summary: "A trek.", durationDays: 6, difficulty: "EASY", category: "TREKKING", status: "DRAFT", priceUsd: 2100, days: [{ dayNumber: 1, title: "Arrive", activities: [], mealsIncluded: [] }] };
  it("is optional", () => {
    assert.equal(itineraryAdminSchema.safeParse(base).success, true);
    assert.equal(itineraryAdminSchema.safeParse({ ...base, singlePriceUsd: null }).success, true);
  });
  it("must be above the shared price", () => {
    assert.equal(itineraryAdminSchema.safeParse({ ...base, singlePriceUsd: 2700 }).success, true);
    assert.equal(itineraryAdminSchema.safeParse({ ...base, singlePriceUsd: 2100 }).success, false);
    assert.equal(itineraryAdminSchema.safeParse({ ...base, singlePriceUsd: 1500 }).success, false);
    assert.equal(itineraryAdminSchema.safeParse({ ...base, singlePriceUsd: 0 }).success, false);
  });
});
