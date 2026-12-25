import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// Village pages (/villages/<village>), against the SAMPLE data in
// e2e/support/sample-public-data.ts: each shows only its own village's data.

test("the villages index links to each village", async ({ page }) => {
  const res = await page.goto("/villages");
  expect(res?.status()).toBe(200);
  const main = page.locator("main");
  for (const [name, href] of [
    ["Colihaut", "/villages/colihaut"],
    ["Dublanc and Syndicate", "/villages/dublanc"],
    ["Bioche", "/villages/bioche"],
  ]) {
    await expect(main.getByRole("link", { name: new RegExp(`^${name}`) })).toHaveAttribute(
      "href",
      href,
    );
  }
});

test("Bioche's page shows only Bioche's projects, events and news", async ({ page }) => {
  const res = await page.goto("/villages/bioche");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Bioche");

  const projects = page.getByRole("region", { name: "Projects in Bioche" });
  await expect(projects.getByRole("link", { name: SAMPLE_NAMES.court })).toBeVisible();
  await expect(projects.getByRole("link", { name: SAMPLE_NAMES.idea })).toBeVisible();
  // A project in all three villages is in each.
  await expect(projects.getByRole("link", { name: SAMPLE_NAMES.fundProject })).toBeVisible();
  await expect(projects.getByText(SAMPLE_NAMES.electricity)).toHaveCount(0);
  await expect(projects.getByText(SAMPLE_NAMES.paused)).toHaveCount(0);

  const promises = page.getByRole("region", { name: "What we promised here" });
  await expect(promises).toContainText("Complete the basketball court");

  const events = page.getByRole("region", { name: "Events" });
  await expect(events.getByRole("link", { name: SAMPLE_NAMES.event })).toHaveAttribute(
    "href",
    `/events#event-${SAMPLE_NAMES.eventSlug}`,
  );
  await expect(events.getByText(SAMPLE_NAMES.pastEvent)).toHaveCount(0);

  const news = page.getByRole("region", { name: "News from here" });
  await expect(news.getByRole("heading", { name: SAMPLE_NAMES.update })).toBeVisible();

  await expect(page.getByRole("region", { name: "Local businesses" })).toContainText(
    "business directory is coming",
  );
  await expect(page.getByRole("link", { name: /Share on WhatsApp/ }).first()).toBeVisible();
});

test("Colihaut's page keeps the on-hold reason and its own past event", async ({ page }) => {
  await page.goto("/villages/colihaut");
  const projects = page.getByRole("region", { name: "Projects in Colihaut" });
  await expect(projects.getByRole("link", { name: SAMPLE_NAMES.paused })).toBeVisible();
  await expect(projects).toContainText(SAMPLE_NAMES.pausedReason);
  await expect(projects.getByText(SAMPLE_NAMES.court)).toHaveCount(0);

  const events = page.getByRole("region", { name: "Events" });
  await expect(events).toContainText(SAMPLE_NAMES.pastEvent);
  await expect(events.getByText(SAMPLE_NAMES.hiddenEvent)).toHaveCount(0);
  await expect(page.getByRole("region", { name: "News from here" })).toContainText(
    "No news from here yet",
  );
});

test("Dublanc's page includes Syndicate", async ({ page }) => {
  await page.goto("/villages/dublanc");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Dublanc and Syndicate");
  const projects = page.getByRole("region", { name: "Projects in Dublanc and Syndicate" });
  await expect(projects.getByRole("link", { name: SAMPLE_NAMES.electricity })).toBeVisible();
  const needs = page.getByRole("region", { name: "What people here have asked for" });
  await expect(needs).toContainText("We need light, water and a good road in Syndicate.");
  await expect(page.getByRole("region", { name: "Local groups" })).toContainText(
    "Dublanc Football Club",
  );
});

test("an unknown village is not found", async ({ page }) => {
  await page.goto("/villages/roseau");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("isn't here yet");
});
