import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// Runs after the read-only specs (playwright.config.ts "-writes" projects): approving an
// event adds public data the other specs count.
//
// "Submit your event" from end to end (Prompt 7.4): a club sends in an event; it waits,
// hidden, in the editors' queue with the sender's details (never public); an editor
// approves it and it shows on the calendar and its own page.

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

/** A day three weeks ahead, as the date box wants it. */
function dayAhead(days: number): string {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

test("a submitted event waits hidden until an editor approves it", async ({
  page,
  browser,
}, testInfo) => {
  test.slow();
  const tag = `${testInfo.project.name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const title = `SAMPLE e2e tournament ${tag}`;
  const sender = `SAMPLE Sender ${tag}`;

  // --- The club sends it in ------------------------------------------------
  await page.goto("/events/submit", { waitUntil: "networkidle" });
  await page.getByLabel("Name of the event").fill(title);
  await page.getByLabel("What kind of event is it?").selectOption("sport");
  await page.getByLabel("Day", { exact: true }).fill(dayAhead(21));
  await page.getByLabel("Starts at").fill("15:00");
  await page.getByLabel("Place").fill("Colihaut playing field");
  await page.getByLabel("Village").selectOption("colihaut");
  await page.getByLabel("Group running it").fill("SAMPLE Colihaut Sports Club");
  await page.getByLabel("Your name").fill(sender);
  await page.getByLabel("Your phone number or email").fill("767 555 0199");
  await page.getByLabel(/I am part of the group running this event/).check();
  await page.getByRole("button", { name: "Send the event" }).click();
  await expect(page.getByText("Thank you. Your event is with us.")).toBeVisible();

  // Not public yet, and the sender is never shown.
  await page.goto("/events");
  await expect(page.getByText(title)).toHaveCount(0);
  await expect(page.getByText(sender)).toHaveCount(0);

  // --- An editor finds it in the queue and approves it --------------------
  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/content/events");
  const waiting = editor.getByRole("region", { name: /Waiting for approval/ });
  await expect(waiting.getByText(`sent in by ${sender}`, { exact: false })).toBeVisible();
  await waiting.getByRole("link", { name: title }).click();
  await expect(editor.getByText(sender)).toBeVisible();
  await expect(editor.getByRole("link", { name: "767 555 0199" })).toHaveAttribute(
    "href",
    "tel:7675550199",
  );
  await editor.getByRole("button", { name: "Approve: put it on the calendar" }).click();
  await expect(editor.getByText("Approved: the event is on the calendar now.")).toBeVisible();
  // (Next keeps the list page it came from in the DOM, hidden: count visible text only.)
  await expect(
    editor.getByText("On the Events page", { exact: true }).filter({ visible: true }),
  ).toHaveCount(1);

  // --- On the calendar and its own page, still without the sender ---------
  await expect(async () => {
    await page.goto("/events");
    await expect(
      page.getByRole("region", { name: "Coming up" }).getByRole("link", { name: title }),
    ).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 90_000 });
  await page.getByRole("region", { name: "Coming up" }).getByRole("link", { name: title }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(
    page.getByText("Organised by SAMPLE Colihaut Sports Club").filter({ visible: true }),
  ).toHaveCount(1);
  await expect(page.getByText(sender)).toHaveCount(0);
  await expect(page.getByText("767 555 0199")).toHaveCount(0);
  await editor.context().close();
});
