import { expect, test, type Page } from "@playwright/test";

// Contact (Prompt 3.5). Messages are saved in the e2e database (never emailed: email isn't
// set up there). Every test sends from the same address, and the rate limit allows three
// messages in ten minutes, so only two tests here actually send (one per browser project).

async function fillGood(page: Page) {
  await page.getByLabel("Your name", { exact: true }).fill("SAMPLE Visitor");
  await page.getByLabel("Phone or WhatsApp number").fill("767 555 0142");
  await page.getByLabel("Your village (optional)").selectOption("dublanc");
  await page
    .getByLabel("Your message", { exact: true })
    .fill("SAMPLE text. When is the next clean-up?");
}

test("says how fast we reply, and how the message is kept private", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Contact");
  await expect(page.getByText("We aim to reply within 3 days.").first()).toBeVisible();
  await expect(page.getByText(/It is never shown on the website/)).toBeVisible();
});

test("explains mistakes field by field and keeps what was typed", async ({ page }) => {
  await page.goto("/contact");
  await page.getByLabel("Your message", { exact: true }).fill("SAMPLE text. Kept after a mistake.");
  await page.getByLabel("Email (optional)").fill("not-an-email");
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Please check the boxes marked below.")).toBeVisible();
  await expect(page.getByText("Tell us your name, so we know who to answer.")).toBeVisible();
  await expect(page.getByText("Check the email address, like name@example.com.")).toBeVisible();
  await expect(page.getByLabel("Your name", { exact: true })).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Your message", { exact: true })).toHaveValue(
    "SAMPLE text. Kept after a mistake.",
  );
});

test("a question about a money entry arrives with its number", async ({ page }) => {
  await page.goto("/contact?ref=12");
  await expect(page.getByText(/You are asking about money entry/)).toContainText("#12");
  await expect(page.getByLabel("Money entry number (optional)")).toHaveValue("12");
});

test("hides the spam trap from people", async ({ page }) => {
  await page.goto("/contact");
  await expect(page.locator('input[name="website"]')).not.toBeInViewport();
  await expect(page.getByRole("textbox", { name: "Leave this empty" })).toHaveCount(0);
});

test("sends a message", async ({ page, isMobile }) => {
  test.skip(!isMobile, "sent once, on the phone (the rate limit is shared)");
  await page.goto("/contact");
  await fillGood(page);
  await page.getByRole("button", { name: "Send message" }).click();
  await expect(page.getByText("Thank you. Your message is on its way.")).toBeVisible();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the form still sends", async ({ page, isMobile }) => {
    test.skip(isMobile, "sent once, on desktop (the rate limit is shared)");
    await page.goto("/contact");
    await fillGood(page);
    await page.getByRole("button", { name: "Send message" }).click();
    await expect(page.getByText("Thank you. Your message is on its way.")).toBeVisible();
  });
});
