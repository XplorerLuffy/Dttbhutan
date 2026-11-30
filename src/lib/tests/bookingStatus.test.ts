import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { canMarkCompleted, completableFrom, completeTooEarlyMessage, hasEnded } from "../bookingStatus";

const end = new Date("2026-12-13T00:00:00Z"); // a tour ending on the 13th

describe("completing a booking", () => {
  it("is not possible before or during the last day", () => {
    assert.equal(hasEnded(end, new Date("2026-11-30T12:00:00Z")), false);
    assert.equal(hasEnded(end, new Date("2026-12-12T23:59:00Z")), false);
    assert.equal(hasEnded(end, new Date("2026-12-13T10:00:00Z")), false); // still the 13th in Bhutan (16:00)
    assert.equal(hasEnded(end, new Date("2026-12-13T17:59:59Z")), false);
  });
  it("opens at the end of the last day in Bhutan (00:00 on the 14th, 18:00 UTC on the 13th)", () => {
    assert.equal(completableFrom(end).toISOString(), "2026-12-13T18:00:00.000Z");
    assert.equal(hasEnded(end, new Date("2026-12-13T18:00:00Z")), true);
    assert.equal(hasEnded(end, new Date("2026-12-20T00:00:00Z")), true);
  });
  it("needs a confirmed booking", () => {
    const after = new Date("2026-12-20T00:00:00Z");
    assert.equal(canMarkCompleted("CONFIRMED", end, after), true);
    for (const s of ["PENDING", "CANCELLED", "COMPLETED"]) assert.equal(canMarkCompleted(s, end, after), false, s);
    assert.equal(canMarkCompleted("CONFIRMED", end, new Date("2026-12-01T00:00:00Z")), false);
  });
  it("says when it can be done", () => assert.match(completeTooEarlyMessage(end), /after its last day \(13 Dec 2026\)/));
});
