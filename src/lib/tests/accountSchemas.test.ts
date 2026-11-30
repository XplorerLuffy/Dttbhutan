import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { passwordChangeSchema, travelerProfileSchema } from "../validation";

describe("traveler profile", () => {
  it("accepts a name with or without a phone", () => {
    assert.equal(travelerProfileSchema.safeParse({ name: "Pema Dorji", phone: "+975 17 123 456" }).success, true);
    const r = travelerProfileSchema.safeParse({ name: "Pema Dorji" });
    assert.equal(r.success && r.data.phone, "");
  });
  it("trims, and refuses a too-short name or letters in the phone", () => {
    const r = travelerProfileSchema.safeParse({ name: "  Pema  ", phone: " 17123456 " });
    assert.deepEqual(r.success && [r.data.name, r.data.phone], ["Pema", "17123456"]);
    assert.equal(travelerProfileSchema.safeParse({ name: "P" }).success, false);
    assert.equal(travelerProfileSchema.safeParse({ name: "Pema", phone: "call me" }).success, false);
  });
  it("takes no email or role: extra keys are ignored, not stored", () => {
    const r = travelerProfileSchema.safeParse({ name: "Pema", email: "x@y.z", role: "ADMIN" });
    assert.equal(r.success && "role" in r.data, false);
    assert.equal(r.success && "email" in r.data, false);
  });
});

describe("password change", () => {
  const ok = { currentPassword: "OldPassw0rd!", newPassword: "NewPassw0rd!x", confirmPassword: "NewPassw0rd!x" };
  it("accepts a strong, confirmed, different password", () => assert.equal(passwordChangeSchema.safeParse(ok).success, true));
  it("refuses weak, mismatched and unchanged passwords", () => {
    assert.equal(passwordChangeSchema.safeParse({ ...ok, newPassword: "short", confirmPassword: "short" }).success, false);
    assert.equal(passwordChangeSchema.safeParse({ ...ok, confirmPassword: "Different1!xx" }).success, false);
    assert.equal(passwordChangeSchema.safeParse({ ...ok, newPassword: ok.currentPassword, confirmPassword: ok.currentPassword }).success, false);
    assert.equal(passwordChangeSchema.safeParse({ ...ok, currentPassword: "" }).success, false);
  });
});
