import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildPriceNote } from "../priceNote";

describe("price note", () => {
  it("does not say the SDF is included when the package excludes it", () => {
    const n = buildPriceNote(["Sightseeing entry fees", "visa processing"], ["International flights", "Sustainable Development Fee (SDF)", "Visa fee"]);
    assert.equal(n, "Includes guide, transport and hotels. SDF not included");
    assert.doesNotMatch(n, /Includes[^.]*SDF/);
  });
  it("says it is included when the package lists it under includes", () => {
    assert.equal(buildPriceNote(["Guide", "Daily Sustainable Development Fee"], ["Flights"]), "Includes guide, transport, hotels and the daily SDF");
  });
  it("says nothing about the SDF when the package is silent", () => {
    assert.equal(buildPriceNote(["Meals"], ["Flights"]), "Includes guide, transport and hotels");
  });
  it("drops a part the package excludes", () => {
    assert.equal(buildPriceNote([], ["Hotels and accommodation", "SDF"]), "Includes guide and transport. SDF not included");
    assert.equal(buildPriceNote([], ["Guide", "Transport", "Hotels"]), "");
  });
  it("excluding wins if a list mentions it both ways", () => {
    assert.match(buildPriceNote(["SDF"], ["SDF"]), /SDF not included/);
  });
});
