import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// The monthly report button: preview both PDFs, publish them as the treasurer, and find them
// on the public Every Dollar page. The Fund's books, so the campaign figures other specs
// check stay as they are.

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
    await expect(page).toHaveURL(/\/admin\/two-factor/, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    if (/\/admin\/two-factor/.test(page.url())) {
      await page.getByLabel("6-digit code").fill(E2E_TOTP_CODE);
      await page.getByRole("button", { name: "Continue" }).click();
    }
    await expect(page).toHaveURL(/\/admin(\?|$)/, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  return page;
}

async function expectPdf(page: Page, href: string) {
  const res = await page.request.get(href);
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
  expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");
}

test("monthly report: preview, publish, then listed on Every Dollar", async ({ browser }) => {
  test.slow();
  const keeper = await signIn(browser, E2E_USERS.bookkeeper);
  await keeper.goto("/admin/reports");
  await expect(keeper.getByRole("heading", { level: 1 })).toHaveText("Monthly reports");

  await keeper.getByLabel("Which books").selectOption("fund");
  const month = await keeper.getByLabel("Month").inputValue();
  const monthLabel = (await keeper.locator("select[name=month] option:checked").textContent())!;
  await keeper.getByLabel("Ask in person: when and where").fill("SAMPLE Saturday, 10am");

  // Previews (opened in a new tab by the buttons) are plain PDFs, saved nowhere.
  for (const format of ["full", "summary"]) {
    await expectPdf(keeper, `/admin/reports/preview?books=fund&month=${month}&format=${format}`);
  }
  const bad = await keeper.request.get("/admin/reports/preview?books=fund&month=2099-01");
  expect(bad.status()).toBe(400);

  await keeper.getByRole("button", { name: "Publish both reports" }).click();
  await expect(keeper).toHaveURL(/\/admin\/reports\?.*saved=1/);
  await expect(keeper.getByText("Reports published.")).toBeVisible();
  const card = keeper.getByRole("listitem").filter({ hasText: `${monthLabel}: The Fund` });
  await expect(card.getByRole("link", { name: /Full monthly report/ })).toBeVisible();

  // The public page lists them, and the links serve the PDFs.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/every-dollar?books=fund");
  const reports = visitor.getByRole("region", { name: "Monthly reports" });
  const row = reports.getByRole("listitem").filter({ hasText: monthLabel });
  await expect(row).toBeVisible();
  const summary = row.getByRole("link", { name: /One-page summary/ });
  await expectPdf(visitor, (await summary.getAttribute("href"))!);
  await expectPdf(
    visitor,
    (await row.getByRole("link", { name: /Full report/ }).getAttribute("href"))!,
  );

  // The campaign's books have their own list (nothing published there by this test).
  await visitor.goto("/every-dollar?books=campaign");
  await expect(visitor.getByRole("region", { name: "Monthly reports" })).toBeVisible();
});

test("reviewers and board members can preview but only the money keepers publish", async ({
  browser,
}) => {
  test.slow();
  const checker = await signIn(browser, E2E_USERS.checker);
  await checker.goto("/admin/reports");
  await checker.getByLabel("Which books").selectOption("campaign");
  await checker.getByRole("button", { name: "Publish both reports" }).click();
  await expect(
    checker.getByText(/Publishing reports is the treasurer's or admin's job/),
  ).toBeVisible();

  const admin = await signIn(browser, E2E_USERS.admin);
  await admin.goto("/admin/reports");
  await expect(admin.getByRole("button", { name: "Publish both reports" })).toBeVisible();
});
