import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { applySameAddress, blankGuestDraft, guestDraftToDetails, guestDetailsSchema, guestsValid, resizeGuests, validateGuestDraft } from "../guestDetails";

const rooms = [{ adults: 2, beds: 1 }];
const person = (n: number) => ({ firstName: ["Pema", "Jean-Luc"][n], lastName: ["Dorji", "O'Neil"][n], dateOfBirth: ["1985-06-15", "1980-01-02"][n], gender: ["F", "M"][n], email: `g${n}@example.com`, street: "12 Main St", unit: "", city: "Thimphu", country: "Bhutan", state: "Thimphu", zip: "11001", phone: "" });
const full = () => ({ ...blankGuestDraft(2), guests: [person(0), person(1)], paymentMethod: "BANK_TRANSFER", acceptedTerms: true });

describe("guest details", () => {
  it("accepts a complete party", () => {
    assert.deepEqual(validateGuestDraft(full(), rooms), {});
    assert.equal(guestDetailsSchema.safeParse(guestDraftToDetails(full(), rooms)).success, true);
  });
  it("a blank form lists every required field per guest", () => {
    const e = validateGuestDraft(blankGuestDraft(2), rooms);
    for (const k of ["firstName", "lastName", "dateOfBirth", "gender", "email", "street", "city", "country", "state"]) assert.ok(e[`guests.1.${k}`], k);
    assert.equal(e["guests.0.firstName"], "First name is required");
    assert.equal(e["guests.0.dateOfBirth"], "Birth date is required");
    assert.equal(e["guests.0.gender"], "Gender is required");
  });
  it("unit and zip code are optional", () => {
    const d = full();
    d.guests[0] = { ...d.guests[0], unit: "", zip: "" };
    assert.deepEqual(validateGuestDraft(d, rooms), {});
    assert.equal(validateGuestDraft(blankGuestDraft(2), rooms)["guests.0.zip"], undefined);
  });
  it("rejects a minor, a bad email and an unknown country", () => {
    const d = full();
    d.guests[0] = { ...d.guests[0], dateOfBirth: "2015-05-05", email: "nope", country: "Atlantis" };
    const e = validateGuestDraft(d, rooms);
    assert.match(e["guests.0.dateOfBirth"], /18/);
    assert.match(e["guests.0.email"], /valid email/);
    assert.equal(e["guests.0.country"], "Country is required");
  });
  it("a guest count that doesn't match the rooms is refused", () => {
    const e = validateGuestDraft({ ...full(), guests: [person(0)], sameAddress: [false] }, rooms);
    assert.ok(e["guests"]);
  });
  it("payment and terms are checked, but are not part of the guests step", () => {
    const e = validateGuestDraft({ ...full(), paymentMethod: "", acceptedTerms: false }, rooms);
    assert.ok(e["paymentMethod"] && e["acceptedTerms"]);
    assert.equal(guestsValid(e), true);
  });
  it("same-address copies guest 1's address into the chosen guests only", () => {
    const d = full();
    d.guests[1] = { ...d.guests[1], street: "", city: "", zip: "", state: "", country: "" };
    const out = applySameAddress({ ...d, sameAddress: [false, true] });
    assert.equal(out.guests[1].street, "12 Main St");
    assert.equal(out.guests[1].zip, "11001");
    assert.equal(out.guests[1].firstName, "Jean-Luc");
    assert.deepEqual(validateGuestDraft({ ...d, sameAddress: [false, true] }, rooms), {});
  });
  it("resizing keeps typed guests and adds blank ones", () => {
    const bigger = resizeGuests(full(), 3);
    assert.equal(bigger.guests.length, 3);
    assert.equal(bigger.guests[0].firstName, "Pema");
    assert.equal(bigger.guests[2].firstName, "");
    assert.equal(resizeGuests(full(), 1).guests.length, 1);
  });
});

import { bookingSchema } from "../validation";
import { detailsMismatch } from "../bookingDetails";

describe("booking API accepts the checkout's payload", () => {
  const payload = (details: unknown, extra: object = {}) => ({ type: "ITINERARY", itineraryId: "i1", departureId: "d1", startDate: "2027-03-14", travelers: 2, rooms: 1, details, ...extra });
  it("a complete guest checkout parses through bookingSchema", () => {
    const r = bookingSchema.safeParse(payload(guestDraftToDetails(full(), rooms)));
    assert.equal(r.success, true, r.success ? "" : JSON.stringify(r.error.flatten()));
  });
  it("an incomplete one is refused", () => {
    const d = guestDraftToDetails(full(), rooms);
    d.guests[1] = { ...d.guests[1], street: "" };
    assert.equal(bookingSchema.safeParse(payload(d)).success, false);
  });
  it("a party that doesn't match the details is caught", () => {
    const d = guestDetailsSchema.parse(guestDraftToDetails(full(), rooms));
    assert.equal(detailsMismatch(d, 2, 1), null);
    assert.match(detailsMismatch(d, 3, 1) ?? "", /number of travelers/);
    assert.match(detailsMismatch(d, 2, 2) ?? "", /number of rooms/);
  });
});

import { parseRoomsParam, roomsToParam } from "../guestRooms";

describe("rooms in the booking page's address", () => {
  it("round-trips a layout", () => {
    assert.equal(roomsToParam([{ adults: 2, beds: 1 }, { adults: 1, beds: 1 }]), "2.1,1.1");
    assert.deepEqual(parseRoomsParam("2.1,1.1"), [{ adults: 2, beds: 1 }, { adults: 1, beds: 1 }]);
  });
  it("refuses layouts the panel could not have made", () => {
    for (const bad of [undefined, "", "abc", "0.1", "5.1", "1.2", "2.3", "2.1,2.1,2.1,2.1,2.1", "2.1;3.1", "-1.1"]) assert.equal(parseRoomsParam(bad), null, String(bad));
  });
});
