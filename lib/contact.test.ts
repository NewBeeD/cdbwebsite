import { describe, expect, it } from "vitest";
import {
  clientIp,
  HONEYPOT_FIELD,
  isHoneypotTripped,
  normalisePhone,
  notificationEmail,
  parseContactForm,
  parseTransactionRef,
  rateVerdict,
  RATE_LIMITS,
} from "./contact";

function form(fields: Record<string, string>): FormData {
  const f = new FormData();
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}

const good = { name: "  SAMPLE   Person ", phone: "767 555 0100", message: "Hello\r\nthere" };

describe("parseContactForm", () => {
  it("accepts a name, a way to reply and a message, tidying them", () => {
    const r = parseContactForm(form(good));
    expect(r).toEqual({
      ok: true,
      value: {
        name: "SAMPLE Person",
        phone: "767 555 0100",
        email: null,
        village: null,
        message: "Hello\nthere",
        transactionNumber: null,
      },
    });
  });

  it("takes an email instead of a phone, lower-cased", () => {
    const r = parseContactForm(form({ ...good, phone: "", email: " Sample@Example.COM " }));
    expect(r.ok && r.value.email).toBe("sample@example.com");
  });

  it("needs some way to reply", () => {
    const r = parseContactForm(form({ ...good, phone: "" }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.phone).toMatch(/phone or WhatsApp/);
  });

  it("says what is wrong, field by field, and keeps what was typed", () => {
    const r = parseContactForm(
      form({
        name: "",
        phone: "call me",
        email: "nope",
        village: "roseau",
        message: " ",
        transactionNumber: "12a",
      }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(Object.keys(r.errors).sort()).toEqual(
      ["email", "message", "name", "phone", "transactionNumber", "village"].sort(),
    );
    expect(r.values.phone).toBe("call me");
  });

  it("limits the length of a message", () => {
    const r = parseContactForm(form({ ...good, message: "x".repeat(3001) }));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors.message).toMatch(/3001/);
  });

  it("keeps a village and an entry number", () => {
    const r = parseContactForm(form({ ...good, village: "dublanc", transactionNumber: "#12" }));
    expect(r.ok && r.value).toMatchObject({ village: "dublanc", transactionNumber: 12 });
  });
});

describe("parseTransactionRef", () => {
  it("reads whole entry numbers only", () => {
    expect(parseTransactionRef("12")).toBe(12);
    expect(parseTransactionRef(" #7 ")).toBe(7);
    expect(parseTransactionRef("0")).toBeNull();
    expect(parseTransactionRef("-3")).toBeNull();
    expect(parseTransactionRef("1.5")).toBeNull();
    expect(parseTransactionRef("12345678")).toBeNull();
    expect(parseTransactionRef("abc")).toBeNull();
    expect(parseTransactionRef(undefined)).toBeNull();
  });
});

describe("normalisePhone", () => {
  it("takes local and international numbers", () => {
    expect(normalisePhone("767-555-0100")).toBe("767-555-0100");
    expect(normalisePhone("+1 (767) 555 0100")).toBe("+1 (767) 555 0100");
    expect(normalisePhone("+44 20 7946 0000")).toBe("+44 20 7946 0000");
  });

  it("refuses words and too few digits", () => {
    expect(normalisePhone("555")).toBeNull();
    expect(normalisePhone("my cell")).toBeNull();
    expect(normalisePhone("")).toBeNull();
  });
});

describe("spam protection", () => {
  it("spots a filled-in honeypot", () => {
    expect(isHoneypotTripped(form({ [HONEYPOT_FIELD]: "http://spam.example" }))).toBe(true);
    expect(isHoneypotTripped(form({ [HONEYPOT_FIELD]: "" }))).toBe(false);
    expect(isHoneypotTripped(form({}))).toBe(false);
  });

  it("lets people through, slows one sender down, and stops a flood", () => {
    expect(rateVerdict({ sender10Min: 0, senderDay: 0, everyoneHour: 0 })).toBe("ok");
    expect(
      rateVerdict({ sender10Min: RATE_LIMITS.perSender10Min - 1, senderDay: 5, everyoneHour: 10 }),
    ).toBe("ok");
    expect(
      rateVerdict({ sender10Min: RATE_LIMITS.perSender10Min, senderDay: 3, everyoneHour: 10 }),
    ).toBe("slow-down");
    expect(
      rateVerdict({ sender10Min: 0, senderDay: RATE_LIMITS.perSenderDay, everyoneHour: 10 }),
    ).toBe("slow-down");
    expect(
      rateVerdict({ sender10Min: 0, senderDay: 0, everyoneHour: RATE_LIMITS.everyoneHour }),
    ).toBe("busy");
  });

  it("takes the visitor's address from the first forwarded hop", () => {
    expect(clientIp(new Headers({ "x-forwarded-for": "203.0.113.9, 10.0.0.1" }))).toBe(
      "203.0.113.9",
    );
    expect(clientIp(new Headers({ "x-real-ip": "203.0.113.10" }))).toBe("203.0.113.10");
    expect(clientIp(new Headers())).toBe("unknown");
  });
});

describe("notificationEmail", () => {
  it("gives the admin everything needed to answer", () => {
    const { subject, text } = notificationEmail(
      {
        name: "SAMPLE Person",
        phone: "767 555 0100",
        email: null,
        village: "bioche",
        message: "What was entry 12 for?",
        transactionNumber: 12,
      },
      { everyDollar: "https://example.test/every-dollar#entry-12" },
    );
    expect(subject).toBe("Website message from SAMPLE Person about entry #12");
    expect(text).toContain("Phone / WhatsApp: 767 555 0100");
    expect(text).toContain("Email: not given");
    expect(text).toContain("Village: Bioche");
    expect(text).toContain("#12 (https://example.test/every-dollar#entry-12)");
    expect(text).toContain("What was entry 12 for?");
  });
});
