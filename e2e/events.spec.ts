import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// Events (Prompt 3.5), on the SAMPLE e2e data. Runs on the 360x740 phone and on desktop.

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
  expect(decodeURIComponent(share ?? "")).toContain(`/events#event-${SAMPLE_NAMES.eventSlug}`);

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

test("the calendar file points back at the event on the list", async ({ request }) => {
  const res = await request.get(`/events/${SAMPLE_NAMES.eventSlug}/calendar.ics`);
  expect(res.status()).toBe(200);
  const ics = (await res.text()).replace(/\r\n /g, "");
  expect(ics).toContain(`/events#event-${SAMPLE_NAMES.eventSlug}`);
  expect(ics).toContain("LOCATION:Bioche basketball court\\, Dominica");
});

test("has a date stamp and a share button", async ({ page }) => {
  await page.goto("/events");
  await expect(page.getByText(/^Last updated \d/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Share on WhatsApp" }).last()).toBeVisible();
});
