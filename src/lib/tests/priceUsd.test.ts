import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { itineraryAdminSchema } from "../validation";
import { formatUsd } from "../currency";

const base = {
  title: "Druk Path Trek", slug: "druk-path-trek", summary: "A trek.", durationDays: 6, pricePerPerson: 94500,
  difficulty: "EASY", category: "TREKKING", status: "DRAFT",
  days: [{ dayNumber: 1, title: "Arrive", activities: [], mealsIncluded: [] }],
};

describe("package USD price (admin)", () => {
  it("is optional: absent or null is fine", () => {
    assert.equal(itineraryAdminSchema.safeParse(base).success, true);
    const r = itineraryAdminSchema.safeParse({ ...base, priceUsd: null });
    assert.equal(r.success && r.data.priceUsd, null);
  });
  it("accepts a positive amount with cents", () => {
    const r = itineraryAdminSchema.safeParse({ ...base, priceUsd: 1250.5 });
    assert.equal(r.success && r.data.priceUsd, 1250.5);
  });
  it("refuses zero, negatives and text", () => {
    for (const bad of [0, -5, "1250", Number.NaN]) assert.equal(itineraryAdminSchema.safeParse({ ...base, priceUsd: bad }).success, false, String(bad));
  });
  it("USD is shown as set, with two decimals", () => {
    assert.equal(formatUsd(1250), "$1,250.00");
    assert.equal(formatUsd(850.5), "$850.50");
  });
});
