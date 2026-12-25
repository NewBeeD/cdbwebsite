import { expect, test } from "@playwright/test";

// The promise tracker (Prompt 7.2), read only. The 21 promises of "Our four communities"
// come from the migration itself (all Not started); the admin spec
// (promises-admin.spec.ts, a "-writes" project) adds its own SAMPLE promises afterwards.

test("the tracker lists every manifesto promise with its status", async ({ page }) => {
  const res = await page.goto("/plan/promises");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "What I said vs. what's happened",
  );
  await expect(page.getByRole("status").filter({ hasText: "promises" })).toContainText(
    "21 promises",
  );
  const court = page.locator("#promise-bioche-basketball-court");
  await expect(court.getByRole("heading", { level: 2 })).toContainText(
    "Complete the basketball court",
  );
  await expect(court).toContainText("Not started");
  await expect(court).toContainText("Bioche");
  await expect(court.getByRole("link", { name: /Plan \d+:/ })).toHaveAttribute(
    "href",
    "/plan/youth-and-sport",
  );
  // Every promise keeps its history, starting with the day it was added.
  await court.getByText("History").click();
  await expect(court).toContainText("Added to the tracker: Not started.");

  await expect(page.getByRole("link", { name: /Share on WhatsApp/ }).first()).toBeVisible();
  await expect(page.getByText(/Last updated/).first()).toBeVisible();
});

test("filters live in the URL and Dublanc includes Syndicate", async ({ page }) => {
  await page.goto("/plan/promises?village=bioche");
  await expect(page.getByRole("status").filter({ hasText: "Showing" })).toContainText(
    "Showing 4 of 21 promises: in Bioche",
  );
  await expect(page.locator("#promise-colihaut-hurricane-shelter")).toHaveCount(0);

  await page.goto("/plan/promises?village=dublanc");
  await expect(page.locator("#promise-syndicate-electricity")).toContainText("Syndicate");
  await expect(page.locator("#promise-dublanc-community-centre")).toBeVisible();

  // An unknown filter is ignored, so an old link still opens.
  await page.goto("/plan/promises?status=nonsense");
  await expect(page.getByRole("status").filter({ hasText: "promises" })).toContainText(
    "21 promises",
  );
});

test("the plan and village pages link to the promises", async ({ page }) => {
  await page.goto("/plan");
  await page.getByRole("link", { name: "Open the promise tracker" }).click();
  await expect(page).toHaveURL(/\/plan\/promises$/);

  await page.goto("/villages/dublanc");
  const promises = page.getByRole("region", { name: "What we promised here" });
  await expect(promises).toContainText("Rebuild the Dublanc community centre");
  await expect(promises).toContainText("Electricity for Syndicate");
  await expect(promises).toContainText("Not started");
});

test("the past government promises record opens, even when empty", async ({ page }) => {
  const res = await page.goto("/plan/promises/past");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator("main")).toContainText(/source/i);
});
