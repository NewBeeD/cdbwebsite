import { expect, test } from "@playwright/test";
import { EXPECTED_HOME_MONEY, SAMPLE_NAMES } from "./support/sample-public-data";

// Every Dollar (Prompt 3.4), on the SAMPLE e2e data. Runs on the 360x740 phone and on desktop.
// Entry numbers follow the order sample-public-data.ts enters them: the sound hire is #3,
// the pending gift #6, and the correction to the sound hire #10.

/** Things that must never appear in public, on the page or in the CSV. */
const NEVER_PUBLIC = [
  SAMPLE_NAMES.pendingEntry,
  SAMPLE_NAMES.shyDonor,
  SAMPLE_NAMES.workerName,
  "555 0199", // a donor's phone number
  "SAMPLE receipt (original)",
];

test("shows the campaign's books, labelled, with approved entries only", async ({ page }) => {
  await page.goto("/every-dollar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Every Dollar");
  await expect(page.getByRole("heading", { name: "How to read this page" })).toBeVisible();

  const tabs = page.getByRole("navigation", { name: "Which books" });
  await expect(tabs.getByRole("link", { name: "Campaign + project gifts" })).toHaveAttribute(
    "aria-current",
    "page",
  );

  // The same totals as the home page, and said to be two sets of books added together.
  const totals = page.getByRole("region", { name: "The totals" });
  await expect(totals).toContainText("added together. The Fund is not included.");
  await expect(totals).toContainText(EXPECTED_HOME_MONEY.raised);
  await expect(totals).toContainText(EXPECTED_HOME_MONEY.spent);
  await expect(totals).toContainText(EXPECTED_HOME_MONEY.balance);
  await expect(totals).toContainText(`${EXPECTED_HOME_MONEY.inKind} in gifts of goods and time`);
  await expect(totals).toContainText("of all spending");

  const main = page.locator("main");
  for (const text of [...NEVER_PUBLIC, SAMPLE_NAMES.fundGift]) {
    await expect(main.getByText(text)).toHaveCount(0);
  }

  // Money in: named only with consent, the original currency, in-kind as an estimate.
  const moneyIn = page.getByRole("region", { name: "Money in" });
  await expect(moneyIn.getByText(SAMPLE_NAMES.namedDonor)).toBeVisible();
  await expect(moneyIn.getByText("Anonymous donor").first()).toBeVisible();
  await expect(moneyIn).toContainText("US$100.00 at EC$2.7 each");
  await expect(moneyIn.getByText("Estimated value").first()).toBeVisible();
  await expect(moneyIn).toContainText("From the diaspora");

  // Money out: workers counted, businesses named, the redacted receipt, both ends of a correction.
  const moneyOut = page.getByRole("region", { name: "Money out" });
  await expect(moneyOut.getByText("Labour: 3 workers, 2 days")).toBeVisible();
  await expect(moneyOut.getByText(SAMPLE_NAMES.soundBusiness).first()).toBeVisible();
  await expect(moneyOut.getByRole("link", { name: "Corrects entry #3" })).toHaveAttribute(
    "href",
    "#entry-3",
  );
  await expect(moneyOut.getByRole("link", { name: "entry #10" })).toHaveAttribute(
    "href",
    "#entry-10",
  );
  await expect(moneyOut.getByRole("link", { name: /See receipt/ })).toHaveAttribute(
    "href",
    /^\/files\/[0-9a-f-]{36}$/,
  );
  await expect(
    moneyOut.getByText("Entered by the Treasurer. Approved by a Reviewer").first(),
  ).toBeVisible();
  await expect(moneyOut.getByRole("link", { name: "Ask about #3" })).toHaveAttribute(
    "href",
    "/contact?ref=3",
  );

  // October was checked against the bank; November not yet.
  const checks = page.getByRole("region", { name: "Checked against the bank" });
  await expect(checks.getByRole("row", { name: /October 2026/ })).toContainText("Reconciled");
  await expect(checks.getByRole("row", { name: /November 2026/ })).toContainText("Not checked yet");
});

test("the Fund's books are separate and wear the Fund's paint", async ({ page }) => {
  await page.goto("/every-dollar");
  await page
    .getByRole("navigation", { name: "Which books" })
    .getByRole("link", { name: "The Fund" })
    .click();
  await expect(page).toHaveURL(/\/every-dollar\?books=fund$/);
  await expect(page.locator('[data-brand="fund"]').first()).toBeVisible();
  const totals = page.getByRole("region", { name: "The totals" });
  await expect(totals).toContainText("Never added to the campaign's.");
  await expect(totals).toContainText("EC$1,000.00");
  await expect(page.getByText(SAMPLE_NAMES.fundGift)).toBeVisible();
  await expect(page.getByText(SAMPLE_NAMES.soundHire)).toHaveCount(0);
});

test("a project's money box links to just that project's entries", async ({ page }) => {
  await page.goto("/every-dollar?project=sample-e2e-court");
  await expect(page.getByText("Showing only the money for")).toContainText(SAMPLE_NAMES.court);
  await expect(page.getByText("SAMPLE: Fencing wire, donated")).toBeVisible();
  await expect(page.getByText(SAMPLE_NAMES.soundHire)).toHaveCount(0);

  await page.goto("/every-dollar?project=no-such-project");
  await expect(page.getByText("No such project")).toBeVisible();
});

test("the CSV has the public entries and nothing private", async ({ request }) => {
  const res = await request.get("/every-dollar/data.csv");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("text/csv");
  expect(res.headers()["content-disposition"]).toMatch(/attachment; filename="every-dollar-/);
  const csv = await res.text();
  const lines = csv
    .replace(/^\uFEFF/, "")
    .trim()
    .split("\r\n");
  expect(lines[0]).toMatch(/^entry_number,date,direction,books,/);
  expect(lines).toHaveLength(1 + 8); // 8 approved campaign + project-gift entries
  expect(csv).toContain(SAMPLE_NAMES.namedDonor);
  expect(csv).toContain("Labour: 3 workers, 2 days");
  for (const text of [...NEVER_PUBLIC, SAMPLE_NAMES.fundGift]) expect(csv).not.toContain(text);

  const fund = await (await request.get("/every-dollar/data.csv?books=fund")).text();
  expect(fund).toContain(SAMPLE_NAMES.fundGift);
  expect(fund).not.toContain(SAMPLE_NAMES.soundHire);
});

test("Every Dollar reads well at 320px with big text", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await page.goto("/every-dollar");
  await page.getByRole("button", { name: "Big text" }).click();
  for (const path of ["/every-dollar", "/every-dollar?books=fund"]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-text", "big");
    await expect(page.getByRole("region", { name: "The totals" })).toBeVisible();
    expect(await overflow(), path).toBeLessThanOrEqual(0);
  }
});
