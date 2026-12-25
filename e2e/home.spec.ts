import { expect, test } from "@playwright/test";
import { EXPECTED_HOME_MONEY, SAMPLE_NAMES } from "./support/sample-public-data";

// The home page (Prompt 3.1), against the SAMPLE data in e2e/support/sample-public-data.ts.
// Runs on the 360x740 phone and on desktop.

test("hero answers who and what: name, slogan, villages, greeting, photo place", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Danphil Daniel");
  await expect(page.locator("main").getByText("Less talk. More service.")).toBeVisible();
  const main = page.locator("main");
  await expect(
    main.getByText("Still serving Colihaut, Dublanc (including Syndicate) and Bioche."),
  ).toBeVisible();
  await expect(main.getByText("Bonjou!")).toHaveAttribute("lang", "acf");
  await expect(main.getByText(/photo of Danphil Daniel in the community/)).toBeVisible();
});

test("live project cards: bars from milestones, actions for advocating, reasons for on hold", async ({
  page,
}) => {
  await page.goto("/");
  const projects = page.getByRole("region", { name: "Projects on the go" });
  const cards = projects.getByRole("listitem");
  await expect(cards).toHaveCount(3);

  // In progress leads; its bar is worked out from 1 of 4 milestones and explains itself.
  const court = cards.first();
  await expect(court.getByRole("link", { name: SAMPLE_NAMES.court })).toHaveAttribute(
    "href",
    "/projects/sample-e2e-court",
  );
  await expect(court.getByRole("meter")).toHaveAttribute("aria-valuenow", "25");
  await court.getByText("Why 25%?").click();
  await expect(court.getByText("1 of 4 milestones done:")).toBeVisible();
  await expect(court.getByText("(done 26 Sept 2026)")).toBeVisible();
  await expect(court.getByText("(sample data, not real)")).toBeAttached();

  // Advocating shows the actions taken, never a bar.
  const power = cards.filter({ hasText: SAMPLE_NAMES.electricity });
  await expect(power.getByRole("meter")).toHaveCount(0);
  await expect(power.getByText(/actions taken, last one 2 Dec/)).toBeVisible();
  await expect(power.getByText("Dublanc (Syndicate)")).toBeVisible();

  // On hold always says why.
  await expect(
    cards.filter({ hasText: SAMPLE_NAMES.paused }).getByText(`: ${SAMPLE_NAMES.pausedReason}`),
  ).toBeVisible();

  // Ideas wait on the Projects page; the Fund's projects live in the Fund's section.
  await expect(projects.getByText(SAMPLE_NAMES.idea)).toHaveCount(0);
  await expect(projects.getByText(SAMPLE_NAMES.fundProject)).toHaveCount(0);
  await expect(projects.getByRole("link", { name: "See every project" })).toHaveAttribute(
    "href",
    "/projects",
  );
});

test("money summary: approved campaign and project money only, labelled, never the Fund", async ({
  page,
}) => {
  await page.goto("/");
  const money = page.getByRole("region", { name: "Every dollar" });
  const figure = (label: string) =>
    money.locator("dl > div").filter({ has: page.locator("dt", { hasText: label }) });

  await expect(figure("Raised").locator("dd")).toContainText(EXPECTED_HOME_MONEY.raised);
  await expect(figure("Spent").locator("dd")).toContainText(EXPECTED_HOME_MONEY.spent);
  await expect(figure("Spent")).toContainText(`Includes ${EXPECTED_HOME_MONEY.fees} in bank fees`);
  await expect(figure("Balance").locator("dd")).toContainText(EXPECTED_HOME_MONEY.balance);
  await expect(figure("Raised")).toContainText("≈ US$");
  await expect(money).toContainText(`Plus ${EXPECTED_HOME_MONEY.inKind} in gifts of goods`);
  await expect(money).toContainText("Campaign money and gifts for named projects");
  await expect(money).toContainText("sample data for testing, not real money");
  await expect(money.getByRole("link", { name: "See every dollar" })).toHaveAttribute(
    "href",
    "/every-dollar",
  );

  // The Fund's figures: a line of their own, in the Fund's paint, never added in. (Other
  // specs may add Fund money, so no exact sums.)
  const fund = money.locator('[data-brand="fund"]');
  await expect(fund).toContainText("Development Fund’s own books");
  await expect(fund).toContainText("never added in");
  await expect(fund).toContainText(/EC\$[\d,.]+ raised, EC\$[\d,.]+ spent/);
  await expect(fund.getByRole("link", { name: "About the Fund" })).toHaveAttribute("href", "/fund");
});

test("next event: the next approved one, with an Add to calendar file", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const section = page.getByRole("region", { name: "Next event" });
  await expect(section.getByRole("heading", { name: SAMPLE_NAMES.event })).toBeVisible();
  // An unapproved event, even a sooner one, never shows.
  await expect(section.getByText(SAMPLE_NAMES.hiddenEvent)).toHaveCount(0);
  await expect(section.getByText("Bioche basketball court")).toBeVisible();
  await expect(section.getByText("For: Everyone · Free")).toBeVisible();

  const add = section.getByRole("link", { name: "Add to my calendar" });
  const href = await add.getAttribute("href");
  expect(href).toBe(`/events/${SAMPLE_NAMES.eventSlug}/calendar.ics`);

  const ics = await request.get(href!);
  expect(ics.ok()).toBe(true);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  const body = await ics.text();
  expect(body).toContain("BEGIN:VEVENT");
  expect(body).toContain(`SUMMARY:${SAMPLE_NAMES.event}`);
  expect(body).toContain("LOCATION:Bioche basketball court\\, Dominica");
  expect(body).toMatch(/DTSTART:\d{8}T\d{6}Z\r\n/);
  expect(body).toMatch(/DTEND:\d{8}T\d{6}Z\r\n/);
});

test("an unapproved event has no calendar file", async ({ request }) => {
  const response = await request.get("/events/sample-e2e-hidden/calendar.ics");
  expect(response.status()).toBe(404);
});

test("latest update and the ways to get involved", async ({ page }) => {
  await page.goto("/");
  const update = page.getByRole("region", { name: "Latest update" });
  await expect(update.getByRole("heading", { name: SAMPLE_NAMES.update })).toBeVisible();
  await expect(update.getByText("Posted 27 Sept 2026")).toBeVisible();
  await expect(update.getByRole("link", { name: /About this project/ })).toHaveAttribute(
    "href",
    "/projects/sample-e2e-court",
  );

  const why = page.getByRole("region", { name: "Why this website exists" });
  await expect(why).toContainText(
    "You deserve to see what is promised, what is done, and where every dollar goes.",
  );

  const involved = page.getByRole("region", { name: "Get involved" });
  await expect(involved.getByRole("link", { name: "Get involved" })).toBeVisible();
  await expect(involved.getByRole("link", { name: "Donate" })).toHaveAttribute("href", "/donate");
  await expect(involved.getByRole("link", { name: /Join WhatsApp updates/ })).toHaveAttribute(
    "href",
    "https://whatsapp.com/channel/SAMPLE-e2e",
  );
});

test("reads well at 320px: no sideways scroll, big text too, buttons stay tappable", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Every dollar" }).locator("dl")).toBeVisible();

  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByRole("button", { name: "Big text" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-text", "big");
  expect(await overflow()).toBeLessThanOrEqual(0);

  // Every button-like link and every summary in main is at least 44px tall.
  const heights = await page
    .locator("main a[class*='min-h-'], main summary")
    .evaluateAll((els) =>
      els
        .filter((el) => (el as HTMLElement).offsetParent !== null)
        .map((el) => [el.textContent?.trim(), el.getBoundingClientRect().height] as const),
    );
  expect(heights.length).toBeGreaterThan(5);
  for (const [text, height] of heights) {
    expect(height, `"${text}" is too small to tap`).toBeGreaterThanOrEqual(44);
  }
});
