import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { keyFromLabel, uniqueKey } from "../categoryKey";
import { categoryLabelSchema } from "../validation";

describe("category keys", () => {
  it("are upper-case words joined by underscores", () => {
    assert.equal(keyFromLabel("Pilgrimage"), "PILGRIMAGE");
    assert.equal(keyFromLabel("Festival & Culture"), "FESTIVAL_CULTURE");
    assert.equal(keyFromLabel("  Family   Tours! "), "FAMILY_TOURS");
  });
  it("drop accents, and survive a name with no letters", () => {
    assert.equal(keyFromLabel("Café Rêves"), "CAFE_REVES");
    assert.equal(keyFromLabel("!!!"), "CATEGORY");
    assert.equal(keyFromLabel("བོད"), "CATEGORY");
  });
  it("stay short", () => assert.ok(keyFromLabel("x".repeat(100)).length <= 40));
  it("don't clash with an existing key", () => {
    assert.equal(uniqueKey("Trekking", ["CULTURAL", "TREKKING"]), "TREKKING_2");
    assert.equal(uniqueKey("Trekking", ["TREKKING", "TREKKING_2"]), "TREKKING_3");
    assert.equal(uniqueKey("Wildlife", ["TREKKING"]), "WILDLIFE");
  });
});

describe("category name", () => {
  it("is trimmed, 2 to 40 characters", () => {
    const r = categoryLabelSchema.safeParse({ label: "  Pilgrimage  " });
    assert.equal(r.success && r.data.label, "Pilgrimage");
    assert.equal(categoryLabelSchema.safeParse({ label: "A" }).success, false);
    assert.equal(categoryLabelSchema.safeParse({ label: "   " }).success, false);
    assert.equal(categoryLabelSchema.safeParse({ label: "x".repeat(41) }).success, false);
  });
});
