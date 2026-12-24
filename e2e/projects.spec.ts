import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// The project tracker (Prompt 3.3), on the SAMPLE e2e data. Runs on the 360x740 phone and
// on desktop.

test("/projects lists every project with its status, bar or action count, and money", async ({
  page,
}) => {
  await page.goto("/projects");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Projects");
  await expect(page.getByText("Sa nou ka fè")).toHaveAttribute("lang", "acf");

  const cards = page.locator("main ul > li", { has: page.getByRole("heading", { level: 2 }) });
  await expect(cards).toHaveCount(5);

  const court = cards.filter({ hasText: SAMPLE_NAMES.court });
  await expect(
    court.getByRole("meter", { name: `Progress on ${SAMPLE_NAMES.court}` }),
  ).toHaveAttribute(
    "aria-valuetext",
    "25%: 1 of 4 milestones done: Fencing done \u2713, Floor repaired (not yet), Hoops and nets (not yet), Lights (not yet)",
  );
  await expect(court.getByText("Plan: Youth, education and sport")).toBeVisible();
  await expect(court.getByText("of EC$5,000 raised")).toBeVisible();

  // Advocating: an action count, never a progress bar.
  const power = cards.filter({ hasText: SAMPLE_NAMES.electricity });
  await expect(power).toContainText("2 actions taken, last one 2 Dec");
  await expect(power.getByRole("meter", { name: /^Progress/ })).toHaveCount(0);

  // On hold always shows its reason.
  await expect(cards.filter({ hasText: SAMPLE_NAMES.paused })).toContainText(
    SAMPLE_NAMES.pausedReason,
  );
});

test("filters live in the URL, so a filtered list can be shared", async ({ page }) => {
  await page.goto("/projects");
  // Folded until a filter is chosen, so the projects come first on a phone.
  const village = page.getByRole("group", { name: "Village" });
  await expect(village).toBeHidden();
  await page.getByText("Filter projects").click();
  await village.getByRole("link", { name: /^Bioche/ }).click();
  await expect(page).toHaveURL(/\/projects\?village=bioche$/);
  await expect(village.getByRole("link", { name: /^Bioche/ })).toHaveAttribute(
    "aria-current",
    "true",
  );
  await expect(page.getByRole("status")).toContainText("Showing 3 of 5 projects: in Bioche");

  await page.getByRole("group", { name: "Status" }).getByRole("link", { name: /^Idea/ }).click();
  await expect(page).toHaveURL(/\/projects\?village=bioche&status=idea$/);
  await expect(page.getByRole("heading", { level: 2, name: SAMPLE_NAMES.idea })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: SAMPLE_NAMES.court })).toHaveCount(0);
  const share = page.getByRole("link", { name: "Share on WhatsApp" }).first();
  expect(decodeURIComponent((await share.getAttribute("href")) ?? "")).toContain(
    "/projects?village=bioche&status=idea",
  );

  // A shared link opens the same list; unknown values are simply ignored.
  await page.goto("/projects?status=on-hold");
  await expect(page.getByRole("heading", { level: 2, name: SAMPLE_NAMES.paused })).toBeVisible();
  await expect(page.getByRole("status")).toContainText("Showing 1 of 5");
  await page.goto("/projects?village=roseau");
  await expect(page.getByRole("status")).toContainText("5 projects");
});

test("a project page has every part of the plan, in honest words", async ({ page }) => {
  await page.goto("/projects/sample-e2e-court");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SAMPLE_NAMES.court);
  await expect(page.getByText("Sample project, not real")).toBeVisible();

  const main = page.locator("main");
  for (const heading of [
    "What and why",
    "Milestones",
    "Money",
    "Timeline",
    "Partners and donors",
    "Photos",
    "Updates",
    "Volunteers",
    "Problems and delays",
  ]) {
    await expect(
      main.getByRole("heading", { level: 2, name: heading, exact: true }).first(),
    ).toBeVisible();
  }

  await expect(main.getByText("1 of 4 milestones done. The bar above")).toBeVisible();
  const money = page.getByRole("region", { name: "Money" });
  await expect(money).toContainText("EC$5,000.00");
  await expect(money).toContainText("EC$350.00 in gifts of goods and time");
  await expect(money.getByRole("link", { name: /See this project’s 1 entry/ })).toHaveAttribute(
    "href",
    "/every-dollar?project=sample-e2e-court",
  );

  await expect(main.getByText(SAMPLE_NAMES.partner)).toBeVisible();
  await expect(main.getByText(SAMPLE_NAMES.update)).toBeVisible();
  await expect(main.getByText(SAMPLE_NAMES.problem)).toBeVisible();
  await expect(main.getByText("Still open")).toBeVisible();

  // Volunteers are counted, and thanked by name only while their consent stands.
  const volunteers = page.getByRole("region", { name: "Volunteers" });
  await expect(volunteers).toContainText("43.5 hours given over 2 days of work, with 12 turn-outs");
  await expect(volunteers.getByText(SAMPLE_NAMES.thanked)).toBeVisible();
  await expect(page.getByText(SAMPLE_NAMES.withdrawn)).toHaveCount(0);

  await expect(page.getByRole("link", { name: "Donate to this project" }).first()).toHaveAttribute(
    "href",
    "/donate?project=sample-e2e-court",
  );
  await expect(
    page.getByRole("link", { name: "Volunteer for this project" }).first(),
  ).toHaveAttribute("href", "/contact?about=volunteer&project=sample-e2e-court");
  await expect(page.getByText(/^Last updated/)).toBeVisible();
});

test("an advocating project lists each action instead of a bar", async ({ page }) => {
  await page.goto("/projects/sample-e2e-electricity");
  const actions = page.getByRole("region", { name: "Actions taken" });
  await expect(actions.getByRole("listitem")).toHaveCount(2);
  await expect(actions.getByText("Follow-up", { exact: true })).toBeVisible();
  await expect(actions.getByText("To: SAMPLE Ministry").first()).toBeVisible();
  await expect(page.getByRole("meter", { name: /^Progress/ })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Help push for this" }).first()).toBeVisible();
  await expect(page.getByRole("link", { name: "Donate to this project" })).toHaveCount(0);
});

test("an on-hold project shows its reason; an unknown one is not found", async ({ page }) => {
  await page.goto("/projects/sample-e2e-paused");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SAMPLE_NAMES.paused);
  await expect(page.locator("main").getByText(SAMPLE_NAMES.pausedReason).first()).toBeVisible();

  await page.goto("/projects/no-such-project");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page isn't here yet");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("projects read well at 320px with big text", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  await page.goto("/projects");
  await page.getByRole("button", { name: "Big text" }).click();
  for (const path of [
    "/projects",
    "/projects/sample-e2e-court",
    "/projects/sample-e2e-electricity",
  ]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-text", "big");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await overflow(), path).toBeLessThanOrEqual(0);
  }
});

test("a file that isn't public is never served", async ({ request }) => {
  const res = await request.get("/files/00000000-0000-4000-8000-000000000000", {
    maxRedirects: 0,
  });
  expect(res.status()).toBe(404);
  expect((await request.get("/files/not-a-uuid", { maxRedirects: 0 })).status()).toBe(404);
});
