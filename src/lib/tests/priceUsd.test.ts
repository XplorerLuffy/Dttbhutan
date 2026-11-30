import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { itineraryAdminSchema } from "../validation";
import { btnFromUsd, formatUsd } from "../currency";

const base = {
  title: "Druk Path Trek", slug: "druk-path-trek", summary: "A trek.", durationDays: 6,
  difficulty: "EASY", category: "TREKKING", status: "DRAFT",
  days: [{ dayNumber: 1, title: "Arrive", activities: [], mealsIncluded: [] }],
};

describe("package USD price (admin)", () => {
  it("is required: a package needs a USD price", () => {
    assert.equal(itineraryAdminSchema.safeParse(base).success, false);
    assert.equal(itineraryAdminSchema.safeParse({ ...base, priceUsd: null }).success, false);
  });
  it("accepts a positive amount with cents", () => {
    const r = itineraryAdminSchema.safeParse({ ...base, priceUsd: 1250.5 });
    assert.equal(r.success && r.data.priceUsd, 1250.5);
  });
  it("refuses zero, negatives and text", () => {
    for (const bad of [0, -5, "1250", Number.NaN]) assert.equal(itineraryAdminSchema.safeParse({ ...base, priceUsd: bad }).success, false, String(bad));
  });
  it("the Nu. price is not an input: it is worked out from the USD price", () => {
    const r = itineraryAdminSchema.safeParse({ ...base, priceUsd: 1250, pricePerPerson: 1 });
    assert.equal(r.success && "pricePerPerson" in r.data, false);
    assert.equal(btnFromUsd(1250, 95.98), 119975);
    assert.equal(btnFromUsd(850.5, 96), 81648);
  });
  it("USD is shown as set, with two decimals", () => {
    assert.equal(formatUsd(1250), "$1,250.00");
    assert.equal(formatUsd(850.5), "$850.50");
  });
});
