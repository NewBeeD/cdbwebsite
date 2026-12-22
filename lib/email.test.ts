import { describe, expect, it, vi } from "vitest";
import { emailConfig, resendSender } from "./email";

const full = {
  EMAIL_PROVIDER: "resend",
  EMAIL_API_KEY: "re_test",
  EMAIL_FROM: "Website <site@example.test>",
  ADMIN_NOTIFY_EMAIL: "admin@example.test",
};

describe("emailConfig", () => {
  it("is off until a provider and every setting are given", () => {
    expect(emailConfig({})).toMatchObject({ enabled: false });
    expect(emailConfig({ ...full, EMAIL_API_KEY: "" })).toMatchObject({ enabled: false });
    expect(emailConfig({ ...full, EMAIL_PROVIDER: "carrier-pigeon" })).toMatchObject({
      enabled: false,
      reason: expect.stringMatching(/not supported/),
    });
  });

  it("is on with everything set", () => {
    expect(emailConfig(full)).toEqual({
      enabled: true,
      provider: "resend",
      apiKey: "re_test",
      from: "Website <site@example.test>",
      adminTo: "admin@example.test",
    });
  });
});

describe("resendSender", () => {
  it("posts the email, with reply-to, and fails loudly on a refusal", async () => {
    const fetcher = vi.fn(async () => new Response("{}", { status: 200 }));
    await resendSender("re_test", fetcher as unknown as typeof fetch).send(
      { to: "admin@example.test", subject: "Hi", text: "Body", replyTo: "p@example.test" },
      "site@example.test",
    );
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer re_test");
    expect(JSON.parse(init.body as string)).toEqual({
      from: "site@example.test",
      to: ["admin@example.test"],
      subject: "Hi",
      text: "Body",
      reply_to: "p@example.test",
    });

    const refusing = vi.fn(async () => new Response("no", { status: 422 }));
    await expect(
      resendSender("re_test", refusing as unknown as typeof fetch).send(
        { to: "a@example.test", subject: "s", text: "t" },
        "f@example.test",
      ),
    ).rejects.toThrow(/422/);
  });
});
