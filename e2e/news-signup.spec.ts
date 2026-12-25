import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// Runs after the read-only specs (playwright.config.ts "-writes" projects), one file at a
// time: every sign-up comes from the same address and the rate limit allows three in ten
// minutes, so each browser project signs up once.
//
// News sign-ups (Prompt 7.3): the consent is stored with the sign-up; an email sign-up waits
// for its confirmation link (email is off in e2e) and can be stopped from the stop page; a
// WhatsApp sign-up is added to the broadcast list by the admin, in a private list.

async function signIn(browser: Browser, user: E2EUser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto("/admin/sign-in", { waitUntil: "networkidle" });
  await expect(async () => {
    if (/\/admin\/sign-in/.test(page.url())) {
      await page.getByLabel("Email address").fill(user.email);
      await page.getByLabel("Password").fill(E2E_PASSWORD);
      await page.getByRole("button", { name: "Sign in" }).click();
    }
    await expect(page).toHaveURL(user.twoFactor ? /\/admin\/two-factor/ : /\/admin(\?|$)/, {
      timeout: 10_000,
    });
  }).toPass({ timeout: 60_000 });
  if (user.twoFactor) {
    await page.waitForLoadState("networkidle");
    await expect(async () => {
      if (/\/admin\/two-factor/.test(page.url())) {
        await page.getByLabel("6-digit code").fill(E2E_TOTP_CODE);
        await page.getByRole("button", { name: "Continue" }).click();
      }
      await expect(page).toHaveURL(/\/admin(\?|$)/, { timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
  }
  return page;
}

test("an email sign-up waits for its link, and the stop page stops it", async ({
  page,
  browser,
  isMobile,
}) => {
  test.skip(!isMobile, "signed up once, on the phone (the rate limit is shared)");
  test.slow();
  const email = `sample.reader.${Date.now()}@example.test`;
  await page.goto("/news");
  const form = page.getByRole("complementary", { name: "Get the news" });
  await form.getByLabel("Your email address").fill(email);
  await form.getByLabel("Your village (optional)").selectOption("bioche");
  await form.getByLabel(/Yes, send me news from Danphil Daniel by email/).check();
  await form.getByRole("button", { name: "Sign up" }).click();
  await expect(form.getByText("Thank you. Now check your email.")).toBeVisible();

  const admin = await signIn(browser, E2E_USERS.admin);
  await admin.goto("/admin/subscribers");
  const row = admin.locator("article", { hasText: email });
  await expect(row).toContainText("Waiting for them to confirm");
  await expect(row).toContainText("Bioche");
  await expect(row).toContainText("Yes, send me news from Danphil Daniel by email");

  await page.goto("/news/subscription?do=stop");
  await page.getByLabel("Your email address or WhatsApp number").fill(email.toUpperCase());
  await page.getByRole("button", { name: "Stop the news" }).click();
  await expect(page.getByText("Done. No more news emails or messages.")).toBeVisible();

  await admin.reload();
  await expect(admin.locator("article", { hasText: email })).toContainText("Stopped");
  await admin.context().close();
});

test("the admin adds a WhatsApp sign-up to the broadcast list", async ({
  page,
  browser,
  isMobile,
}) => {
  test.skip(isMobile, "signed up once, on desktop (the rate limit is shared)");
  test.slow();
  const last4 = String(Date.now()).slice(-4);
  await page.goto("/news");
  const form = page.getByRole("complementary", { name: "Get the news" });
  await form.getByRole("radio", { name: "On WhatsApp" }).check();
  await form.getByLabel("Your WhatsApp number").fill(`(767) 555-${last4}`);
  await form.getByLabel(/Yes, send me news from Danphil Daniel on WhatsApp/).check();
  await form.getByRole("button", { name: "Sign up" }).click();
  await expect(form.getByText("Thank you. You're on the list for WhatsApp news.")).toBeVisible();

  // An editor can't see the list.
  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/subscribers");
  await expect(editor).toHaveURL(/\/admin\?denied=subscribers/);
  await editor.context().close();

  const admin = await signIn(browser, E2E_USERS.admin);
  await admin.goto("/admin/subscribers");
  const row = admin.locator("article", { hasText: `+1 767 555 ${last4}` });
  await expect(row).toContainText("Add to the WhatsApp list");
  await row.getByRole("button", { name: "I added them to the broadcast list" }).click();
  await expect(admin.getByText("Marked as added to the WhatsApp broadcast list.")).toBeVisible();
  await expect(admin.locator("article", { hasText: `+1 767 555 ${last4}` })).toContainText(
    "Getting news",
  );

  const csv = await admin.request.get("/admin/subscribers/send-list.csv?channel=whatsapp");
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain(`'+1767555${last4}`);
  await admin.context().close();
});
