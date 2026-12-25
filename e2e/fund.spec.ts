import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// The Fund's page (/fund), against the SAMPLE data in e2e/support/sample-public-data.ts.
// It wears the Fund's own paint, shows only the Fund's books, and lists only its projects.

test("the Fund's page: its own paint, its own books and only its projects", async ({ page }) => {
  const res = await page.goto("/fund");
  expect(res?.status()).toBe(200);
  const main = page.locator("main");
  await expect(main.locator('[data-brand="fund"]').first()).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "The Constituency Development Fund",
  );
  await expect(main.getByText("Independent of any party or government").first()).toBeVisible();

  const money = page.getByRole("region", { name: "The Fund’s money" });
  await expect(money).toContainText("Not added to the campaign");
  await expect(
    money.locator("dl > div").filter({ has: page.locator("dt", { hasText: "Raised" }) }),
  ).toContainText("EC$");
  await expect(money.getByRole("link", { name: "See the Fund’s every dollar" })).toHaveAttribute(
    "href",
    "/every-dollar?books=fund",
  );

  const projects = page.getByRole("region", { name: "Projects the Fund pays for" });
  await expect(projects.getByRole("link", { name: SAMPLE_NAMES.fundProject })).toBeVisible();
  await expect(projects.getByText(SAMPLE_NAMES.court)).toHaveCount(0);

  // Still being set up: the gaps are shown, not guessed.
  await expect(main.getByText("still being set up").first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Share on WhatsApp/ }).first()).toBeVisible();
});
