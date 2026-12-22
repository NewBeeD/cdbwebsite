import { describe, expect, it } from "vitest";
import { whatsAppShareHref } from "./ShareOnWhatsApp";

describe("whatsAppShareHref", () => {
  it("puts the text and link in one encoded message", () => {
    expect(whatsAppShareHref("Bioche court & more", "https://example.org/p?a=1")).toBe(
      "https://wa.me/?text=Bioche%20court%20%26%20more%0Ahttps%3A%2F%2Fexample.org%2Fp%3Fa%3D1",
    );
  });
});
