import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { whatsappLink } from "../whatsapp";

describe("whatsapp link", () => {
  it("keeps only the digits and encodes the message", () => {
    assert.equal(whatsappLink("+975 17 12 34 56", "Hi & hello"), "https://wa.me/97517123456?text=Hi%20%26%20hello");
    assert.equal(whatsappLink("00975-17123456", "x"), "https://wa.me/97517123456?text=x");
  });
  it("adds Bhutan's code to a bare local number", () => assert.equal(whatsappLink("17123456", "x"), "https://wa.me/97517123456?text=x"));
  it("is null with no usable number", () => {
    for (const n of ["", null, undefined, "123"]) assert.equal(whatsappLink(n, "x"), null);
  });
});
