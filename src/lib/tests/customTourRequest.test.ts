import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { customTourRequestSchema } from "../validation";

const contact = { name: "Pema Dorji", email: "p@example.com" };
const dates = { contact, startDate: "2027-03-01", endDate: "2027-03-07", travelers: 2 };

describe("custom tour request", () => {
  it("the full form still needs at least one destination", () => {
    assert.equal(customTourRequestSchema.safeParse({ ...dates }).success, false);
    assert.equal(customTourRequestSchema.safeParse({ ...dates, destinationIds: [] }).success, false);
    assert.equal(customTourRequestSchema.safeParse({ ...dates, destinationIds: ["d1"] }).success, true);
  });
  it("a private-dates request on a package needs only dates and travelers", () => {
    const r = customTourRequestSchema.safeParse({ ...dates, itineraryId: "itin1" });
    assert.equal(r.success, true);
    assert.deepEqual(r.success && r.data.destinationIds, []);
  });
  it("the dates still have to run forwards, and the group be 1 to 30", () => {
    assert.equal(customTourRequestSchema.safeParse({ ...dates, itineraryId: "i", endDate: "2027-03-01" }).success, false);
    assert.equal(customTourRequestSchema.safeParse({ ...dates, itineraryId: "i", travelers: 0 }).success, false);
    assert.equal(customTourRequestSchema.safeParse({ ...dates, itineraryId: "i", travelers: 31 }).success, false);
  });
  it("needs a name and a real email to reply to", () => {
    assert.equal(customTourRequestSchema.safeParse({ ...dates, itineraryId: "i", contact: undefined }).success, false);
    assert.equal(customTourRequestSchema.safeParse({ ...dates, itineraryId: "i", contact: { name: "P", email: "p@example.com" } }).success, false);
    assert.equal(customTourRequestSchema.safeParse({ ...dates, itineraryId: "i", contact: { name: "Pema", email: "nope" } }).success, false);
  });
});
