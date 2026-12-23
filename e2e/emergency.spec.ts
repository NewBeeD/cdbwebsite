import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// The emergency page (Prompt 4.4): plain HTML, no JavaScript, loads on 2G. Everything here
// runs with JavaScript turned off, the way a struggling phone on a weak signal might see it.
// (Switching emergency mode on is in emergency-admin.spec.ts, which runs on its own.)

test.use({ javaScriptEnabled: false });

test("/emergency loads with JavaScript off: text only, one file, under 30 KB", async ({ page }) => {
  const files: { url: string; bytes: number }[] = [];
  page.on("response", async (res) => {
    const body = await res.body().catch(() => Buffer.alloc(0));
    files.push({ url: res.url(), bytes: body.byteLength });
  });

  const res = await page.goto("/emergency", { waitUntil: "load" });
  expect(res?.status()).toBe(200);
  expect(res?.headers()["content-type"]).toContain("text/html");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Emergency information");
  for (const heading of [
    "Emergency numbers",
    "Shelters",
    "Roads",
    "Water and supplies",
    "Check on someone",
  ]) {
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
  // Shelters by village, status in words (never colour alone), numbers ready to call.
  await expect(page.getByRole("heading", { level: 3, name: "Bioche" }).first()).toBeVisible();
  await expect(page.getByText(SAMPLE_NAMES.shelter)).toBeVisible();
  await expect(page.locator("li", { hasText: SAMPLE_NAMES.shelter })).toContainText("Nearly full");
  await expect(page.locator("li", { hasText: SAMPLE_NAMES.closedRoad })).toContainText("Closed");
  await expect(page.getByRole("link", { name: "767 555 0100" })).toHaveAttribute(
    "href",
    "tel:7675550100",
  );
  await expect(page.getByText(/Last updated:/)).toBeVisible();
  await expect(page.getByRole("link", { name: "Share this page on WhatsApp" })).toBeVisible();

  // No scripts, no pictures, no stylesheets or fonts to fetch: one request in all.
  await expect(page.locator("script, img, link[rel=stylesheet]")).toHaveCount(0);
  await page.waitForLoadState("networkidle");
  const total = files.reduce((sum, f) => sum + f.bytes, 0);
  expect(files.map((f) => new URL(f.url).pathname)).toEqual(["/emergency"]);
  expect(total).toBeLessThan(30_000);
});

test("readable on the smallest phone, with big touch targets", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/emergency");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  const button = await page.getByRole("button", { name: "Send the request" }).boundingBox();
  expect(button?.height ?? 0).toBeGreaterThanOrEqual(44);
});

test("“Check on someone” works without JavaScript, and never shows in public", async ({
  page,
}, testInfo) => {
  const who = `SAMPLE Auntie ${testInfo.project.name} ${Date.now()}`;
  await page.goto("/emergency");
  const form = page.locator("form");

  // A mistake comes back from the server with the answers kept.
  await form.getByLabel("Name of the person to check on").fill(who);
  await form.getByLabel("Their village").selectOption("bioche");
  await form.getByLabel("Where to find them").fill("SAMPLE text. By the church.");
  await form.getByLabel("Your name").fill("SAMPLE Niece");
  await form.getByLabel("Your phone, WhatsApp number or email").fill("not a number");
  await form.getByRole("button", { name: "Send the request" }).click();
  await expect(page.getByText("Please check the answers marked below.")).toBeVisible();
  await expect(page.getByLabel("Your phone, WhatsApp number or email")).toHaveAttribute(
    "aria-invalid",
    "true",
  );
  await expect(page.getByLabel("Name of the person to check on")).toHaveValue(who);

  await page.getByLabel("Your phone, WhatsApp number or email").fill("+1 212 555 0100");
  await page.getByRole("button", { name: "Send the request" }).click();
  await expect(page).toHaveURL(/\/emergency\?check=sent#check$/);
  await expect(page.getByText("Your request has reached our volunteers.")).toBeVisible();

  // Private: it is never on the public page.
  await page.goto("/emergency");
  await expect(page.getByText(who)).toHaveCount(0);
});

test("a form posted from another site is refused", async ({ request }) => {
  const res = await request.post("/emergency", {
    headers: { Origin: "https://evil.example" },
    form: { personName: "x" },
  });
  expect(res.status()).toBe(403);
});

test("the footer links to the emergency page on every page", async ({ page }) => {
  await page.goto("/about");
  await expect(
    page.getByRole("link", { name: "Emergency information (very light page)" }),
  ).toHaveAttribute("href", "/emergency");
});
