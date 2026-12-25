import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// Events (Prompts 3.5 and 7.4), on the SAMPLE e2e data: the list, month and year views,
// filters, and each event's own page. Runs on the 360x740 phone and on desktop.

test("lists upcoming approved events with calendar and WhatsApp links", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Events");

  const upcoming = page.getByRole("region", { name: "Coming up" });
  const event = upcoming.getByRole("article", { name: SAMPLE_NAMES.event });
  await expect(event).toBeVisible();
  await expect(event.getByText("Day of service", { exact: true })).toBeVisible();
  await expect(event.getByText("Bioche basketball court")).toBeVisible();
  await expect(event.getByText("For: Everyone · Free")).toBeVisible();
  await expect(event.getByText(SAMPLE_NAMES.eventContact)).toBeVisible();
  await expect(event.getByRole("link", { name: "767 555 0123" })).toHaveAttribute(
    "href",
    "tel:7675550123",
  );
  await expect(event.getByRole("link", { name: "Add to my calendar" })).toHaveAttribute(
    "href",
    `/events/${SAMPLE_NAMES.eventSlug}/calendar.ics`,
  );
  const share = await event.getByRole("link", { name: "Share on WhatsApp" }).getAttribute("href");
  expect(decodeURIComponent(share ?? "")).toContain(`/events/${SAMPLE_NAMES.eventSlug}`);

  // Unapproved events never show; past events sit in their own list.
  await expect(page.getByText(SAMPLE_NAMES.hiddenEvent)).toHaveCount(0);
  await expect(upcoming.getByText(SAMPLE_NAMES.pastEvent)).toHaveCount(0);
});

test("past events show their recap", async ({ page }) => {
  await page.goto("/events");
  const past = page.getByRole("region", { name: "Past events" });
  await expect(past.getByRole("heading", { name: SAMPLE_NAMES.pastEvent })).toBeVisible();
  await expect(past.getByText(SAMPLE_NAMES.pastRecap)).toBeVisible();
});

test("the calendar file points back at the event's page", async ({ request }) => {
  const res = await request.get(`/events/${SAMPLE_NAMES.eventSlug}/calendar.ics`);
  expect(res.status()).toBe(200);
  const ics = (await res.text()).replace(/\r\n /g, "");
  expect(ics).toContain(`/events/${SAMPLE_NAMES.eventSlug}`);
  expect(ics).toContain("LOCATION:Bioche basketball court\\, Dominica");
});

test("has a date stamp and a share button", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByText(/^Last updated \d/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Share on WhatsApp" }).last()).toBeVisible();
});

test("each event has its own page, with a map link", async ({ page }) => {
  await page.goto("/events");
  await page
    .getByRole("region", { name: "Coming up" })
    .getByRole("link", { name: SAMPLE_NAMES.event })
    .click();
  await expect(page).toHaveURL(new RegExp(`/events/${SAMPLE_NAMES.eventSlug}$`));
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SAMPLE_NAMES.event);
  const map = page.getByRole("link", { name: /Open in a map/ });
  expect(new URL((await map.getAttribute("href")) ?? "").searchParams.get("query")).toBe(
    "Bioche basketball court, Dominica",
  );
  await expect(page.getByRole("link", { name: "Add to my calendar" })).toBeVisible();

  // A past event shows how it went instead.
  await page.goto("/events/sample-e2e-past");
  await expect(page.getByRole("heading", { name: "How it went" })).toBeVisible();
  await expect(page.getByText(SAMPLE_NAMES.pastRecap)).toBeVisible();
  await expect(page.getByRole("link", { name: "Add to my calendar" })).toHaveCount(0);

  // An event waiting for approval has no page.
  await page.goto("/events/sample-e2e-hidden");
  await expect(page.getByText(SAMPLE_NAMES.hiddenEvent)).toHaveCount(0);
});

test("the month view marks event days and lists them day by day", async ({ page }) => {
  await page.goto("/events");
  await page.getByRole("link", { name: "Month", exact: true }).click();
  await expect(page).toHaveURL(/view=month/);
  const grid = page.getByRole("table");
  await expect(grid.getByRole("columnheader")).toHaveCount(7);
  await expect(grid.getByRole("cell", { name: /\(today\)/ })).toHaveCount(1);

  // The SAMPLE event is 7 days ahead: it may fall next month.
  const day = page.getByRole("link", { name: SAMPLE_NAMES.event });
  if ((await day.count()) === 0) {
    await page.getByRole("navigation", { name: "Other months" }).getByRole("link").last().click();
  }
  await expect(page.getByRole("link", { name: SAMPLE_NAMES.event })).toBeVisible();
  await expect(
    page
      .getByRole("table")
      .getByRole("link", { name: /1 event/ })
      .first(),
  ).toBeVisible();
});

test("the year plan lists the year month by month", async ({ page }) => {
  await page.goto("/events?view=year");
  await expect(page.getByRole("heading", { level: 2, name: /^The plan for \d{4}$/ })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "January" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "December" })).toBeVisible();
  await page.getByRole("navigation", { name: "Other years" }).getByRole("link").first().click();
  await expect(page).toHaveURL(/view=year&year=\d{4}/);
  await expect(page.getByRole("link", { name: "This year" })).toBeVisible();
});

test("filters by village and kind, in the URL", async ({ page }) => {
  await page.goto("/events?village=colihaut");
  await expect(page.getByText(/^Showing events in Colihaut/)).toBeVisible();
  await expect(page.getByRole("link", { name: SAMPLE_NAMES.event })).toHaveCount(0);
  await expect(page.getByRole("link", { name: SAMPLE_NAMES.pastEvent })).toBeVisible();

  await page.goto("/events?type=day_of_service");
  await expect(page.getByRole("link", { name: SAMPLE_NAMES.event })).toBeVisible();
  await expect(page.getByRole("link", { name: SAMPLE_NAMES.pastEvent })).toHaveCount(0);
  await page.getByRole("link", { name: "Show every event" }).click();
  await expect(page).toHaveURL(/\/events$/);
});

test("Submit your event works without JavaScript and asks for what it needs", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/events");
  await page.getByRole("link", { name: "Submit your event" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Submit your event");
  await page.getByRole("button", { name: "Send the event" }).click();
  await expect(page.getByText("Please check the boxes marked below.")).toBeVisible();
  await expect(page.getByText("Tell us your name, so we know who sent it.")).toBeVisible();
  await expect(page.getByText("Please tick this box to send the event in.")).toBeVisible();
  await context.close();
});
