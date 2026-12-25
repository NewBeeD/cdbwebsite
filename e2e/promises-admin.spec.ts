import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// Runs after the read-only specs (playwright.config.ts "-writes" projects): it adds a
// SAMPLE promise and a SAMPLE past promise, which would change the counts promises.spec.ts
// checks. It never touches the manifesto's own promises.
//
// The promise tracker's admin from end to end: an editor adds a promise, marks it Changed
// (refused without a reason, accepted with one), and the public tracker shows the reason
// and the history. A past government promise is refused without a source and shown with one.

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

test("an editor adds a promise and changes it, with the reason in public", async ({
  browser,
}, testInfo) => {
  test.slow();
  const tag = `${testInfo.project.name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const title = `SAMPLE e2e promise ${tag}`;
  const slug = `sample-e2e-${tag}`;

  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/promises");
  await editor.getByRole("link", { name: "Add a promise" }).click();
  await expect(editor).toHaveURL(/\/admin\/promises\/new$/);

  await editor.getByLabel("The promise", { exact: true }).fill(title);
  await editor.getByLabel("Web address (optional)").fill(slug);
  await editor.getByLabel("Bioche").check();
  await editor.getByLabel("Status").selectOption("not_started");
  await editor.getByRole("button", { name: "Add to the promise tracker" }).click();
  await expect(editor).toHaveURL(/\/admin\/promises\/[0-9a-f-]+\?added=1$/);

  // Changed without a reason is refused (the form says so; the database would too).
  await editor.getByLabel("Status").selectOption("changed");
  const reason = editor.getByLabel("Why it changed");
  await reason.fill("");
  await reason.evaluate((el) => el.removeAttribute("required"));
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor.getByText("Say why the promise changed.").first()).toBeVisible();

  await editor.getByLabel("Status").selectOption("changed");
  await editor.getByLabel("Why it changed").fill("SAMPLE: merged into a bigger project.");
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor.getByText(/Saved\. The promise tracker shows it now/)).toBeVisible();

  // The public tracker shows the new status, the reason and the full history.
  const page = await browser.newPage();
  await expect(async () => {
    await page.goto("/plan/promises?status=changed");
    await expect(page.locator(`#promise-${slug}`)).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 120_000 });
  const item = page.locator(`#promise-${slug}`);
  await expect(item).toContainText("Changed");
  await expect(item).toContainText("Why: SAMPLE: merged into a bigger project.");
  await expect(item).toContainText("SAMPLE");
  await item.getByText("History").click();
  await expect(item).toContainText("Added to the tracker: Not started.");
  await expect(item).toContainText("Not started → Changed.");

  await page.context().close();
  await editor.context().close();
});

test("a past government promise needs a source and a date", async ({ browser }, testInfo) => {
  test.slow();
  const tag = `${testInfo.project.name}-${Date.now()}`;
  const title = `SAMPLE e2e past promise ${tag}`;

  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/promises/past/new");
  await editor.getByLabel("The promise", { exact: true }).fill(title);
  await editor.getByLabel("Who made it").fill("SAMPLE Ministry");
  await editor.getByLabel("When it was said").fill("2019-06-01");
  await editor.getByLabel("What the source is").fill("SAMPLE news report");
  await editor.getByRole("button", { name: "Add to the record" }).click();
  // The refusal itself (the form's help text also says "No source, no entry").
  await expect(editor.getByText(/^Add a source: a web link/)).toBeVisible();

  await editor.getByLabel("Web link").fill("https://example.org/sample-report");
  await editor.getByRole("button", { name: "Add to the record" }).click();
  await expect(editor).toHaveURL(/\/admin\/promises\/past\?saved=1$/);

  const page = await browser.newPage();
  await expect(async () => {
    await page.goto("/plan/promises/past");
    await expect(page.getByRole("heading", { name: title })).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 120_000 });
  // Its own entry (the phone run's entry is in the record too).
  const entry = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: title }) });
  await expect(entry.getByRole("link", { name: /SAMPLE news report/ })).toHaveAttribute(
    "href",
    "https://example.org/sample-report",
  );

  await page.context().close();
  await editor.context().close();
});

test("a project lead can't open the promises admin", async ({ browser }) => {
  const lead = await signIn(browser, E2E_USERS.lead);
  await lead.goto("/admin/promises");
  await expect(lead).toHaveURL(/\/admin\?denied=promises/);
  await lead.context().close();
});
