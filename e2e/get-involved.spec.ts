import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// Runs after the read-only specs (playwright.config.ts "-writes" projects): publishing a
// reported problem adds public data.
//
// Get involved from end to end (Prompt 7.5): a volunteer signs up from a project page (the
// list is the admin's only), an idea goes to the ideas box, and a reported problem waits,
// hidden, until an editor publishes it on the Issues list, never with who reported it.
// Each test sends from its own made-up address, so the forms' rate limits never meet.

let address = 0;
async function ownAddress(page: Page) {
  address++;
  await page.setExtraHTTPHeaders({
    "x-forwarded-for": `10.75.${Math.floor(Math.random() * 250)}.${address}`,
  });
}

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
    await expect(page).toHaveURL(user.twoFactor ? /\/admin\/two-factor/ : /\/admin(\?|$)/, {
      timeout: 10_000,
    });
  }).toPass({ timeout: 60_000 });
  if (user.twoFactor) {
    await page.waitForLoadState("networkidle");
    await expect(async () => {
      if (/\/admin\/two-factor/.test(page.url())) {
        await page.getByLabel("6-digit code").fill(E2E_TOTP_CODE);
        await page.getByRole("button", { name: "Continue" }).click();
      }
      await expect(page).toHaveURL(/\/admin(\?|$)/, { timeout: 10_000 });
    }).toPass({ timeout: 60_000 });
  }
  return page;
}

/** A photo carrying a GPS position in its EXIF (it must be gone once saved). */
function photo(): Promise<Buffer> {
  return sharp({ create: { width: 640, height: 480, channels: 3, background: "#6a7a8a" } })
    .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "15/1 30/1 0/1" } })
    .jpeg()
    .toBuffer();
}

const tagFor = (name: string) => `${name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");

test("the menu leads to Get involved, and it leads to every way in", async ({ page }) => {
  await page.goto("/get-involved");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Get involved");
  for (const [name, href] of [
    ["Sign up to volunteer", "/get-involved/volunteer"],
    ["Donate", "/donate"],
    ["Send an idea", "/get-involved/ideas"],
  ] as const) {
    await expect(page.getByRole("link", { name, exact: true })).toHaveAttribute("href", href);
  }
  await expect(
    page.getByRole("main").getByRole("link", { name: "Report a problem", exact: true }),
  ).toHaveAttribute("href", "/get-involved/report");
});

test("a volunteer signs up from a project page; only the admin sees the list", async ({
  page,
  browser,
}, testInfo) => {
  test.slow();
  await ownAddress(page);
  const name = `SAMPLE Volunteer ${tagFor(testInfo.project.name)}`;

  await page.goto("/get-involved/volunteer?project=sample-e2e-court", { waitUntil: "networkidle" });
  await expect(page.getByText("You came from a project page.")).toBeVisible();
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Phone or WhatsApp number").fill("767 555 0142");
  await page.getByLabel("Building and repairs").check();
  await page.getByLabel("Driving").check();
  await page.getByLabel("When are you usually free?").fill("Saturday mornings");
  // Without the permission tick, it isn't sent, and nothing typed is lost.
  await page.getByRole("button", { name: "Sign me up" }).click();
  await expect(page.getByText("Please tick this box")).toBeVisible();
  await expect(page.getByLabel("Your name")).toHaveValue(name);
  await expect(page.getByLabel("Driving")).toBeChecked();
  await page.getByLabel(/keep my details on Danphil Daniel's private volunteer list/).check();
  await page.getByRole("button", { name: "Sign me up" }).click();
  await expect(page.getByText("Thank you for signing up.")).toBeVisible();

  // An editor can't open the list.
  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/volunteers");
  await expect(editor).toHaveURL(/denied=volunteers/);
  await editor.context().close();

  const admin = await signIn(browser, E2E_USERS.admin);
  await admin.goto("/admin/volunteers");
  const card = admin.getByRole("article").filter({ hasText: name });
  await expect(card.getByText("767 555 0142")).toBeVisible();
  await expect(card.getByText("Building", { exact: true })).toBeVisible();
  await expect(card.getByText(SAMPLE_NAMES.court)).toBeVisible();
  await card.getByRole("button", { name: "We got in touch with them" }).click();
  await expect(admin.getByText("Recorded: someone got in touch with them.")).toBeVisible();
  await expect(
    admin
      .getByRole("article")
      .filter({ hasText: name })
      .getByText(/Contacted by SAMPLE/),
  ).toBeVisible();
  await admin.context().close();
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("the ideas box still sends", async ({ page }, testInfo) => {
    await ownAddress(page);
    await page.goto("/get-involved/ideas");
    await page
      .getByLabel("What should we fix next?")
      .fill(`SAMPLE idea ${tagFor(testInfo.project.name)}: benches at the bay`);
    await page.getByLabel("Which village is it for?").selectOption("colihaut");
    await page.getByRole("button", { name: "Send the idea" }).click();
    await expect(page.getByText("Thank you. Your idea is with the team.")).toBeVisible();
  });
});

test("a reported problem waits hidden, then shows without who reported it", async ({
  page,
  browser,
}, testInfo) => {
  test.slow();
  await ownAddress(page);
  const tag = tagFor(testInfo.project.name);
  const place = `SAMPLE Bend by the river ${tag}`;
  const reporter = `SAMPLE Reporter ${tag}`;

  await page.goto("/get-involved/report", { waitUntil: "networkidle" });
  await page.getByLabel("What kind of problem is it?").selectOption("road");
  await page.getByLabel("Village").selectOption("bioche");
  await page.getByLabel("Where exactly?").fill(place);
  await page.getByLabel("What is wrong?").fill("SAMPLE text. A deep hole after the rains.");
  await page.getByLabel("A photo (optional)").setInputFiles({
    name: "hole.jpg",
    mimeType: "image/jpeg",
    buffer: await photo(),
  });
  await page.getByLabel("Your name").fill(reporter);
  await page.getByLabel("Your phone number or email").fill("767 555 0177");
  await page.getByRole("button", { name: "Send the report" }).click();
  const thanks = page.getByText(/Thank you\. Your report is number \d+\./);
  await expect(thanks).toBeVisible();
  const number = Number((await thanks.textContent())?.match(/number (\d+)/)?.[1]);
  expect(number).toBeGreaterThan(0);

  // Not public yet.
  await page.goto("/issues");
  await expect(page.getByText(place)).toHaveCount(0);

  // An editor reads it (with who sent it, privately) and publishes it, photo and all.
  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/issues");
  await editor
    .getByRole("region", { name: /Waiting to be read/ })
    .getByRole("link", { name: new RegExp(`#${number} Road, Bioche`) })
    .click();
  await expect(editor.getByText(`${reporter}: 767 555 0177`)).toBeVisible();
  // The photo reached staff, cleaned: no location left in it.
  const stored = await editor.request.get(`/admin/issues/${number}/photo`);
  expect(stored.ok()).toBe(true);
  const meta = await sharp(await stored.body()).metadata();
  expect(meta.exif).toBeUndefined();

  await editor.getByRole("radio", { name: /Passed to the authorities/ }).check();
  await editor.getByLabel("Show it on the public Issues list").check();
  await editor.getByLabel("Show the photo with it").check();
  await editor.getByRole("button", { name: "Save" }).click();
  // The note is needed, and the photo check.
  await expect(editor.getByText(/Say who it was passed to/)).toBeVisible();
  await expect(editor.getByText("Tick this to show the photo.")).toBeVisible();
  await editor
    .getByLabel("Who it was passed to, and when")
    .fill("SAMPLE Letter to Public Works, 20 Dec");
  await editor.getByLabel(/I have looked at the photo/).check();
  await editor.getByRole("button", { name: "Save" }).click();
  await expect(editor.getByText("Saved. It shows on the public Issues list.")).toBeVisible();
  await editor.context().close();

  // On the Issues list and Bioche's page, with its status and photo, never the reporter.
  await expect(async () => {
    await page.goto("/issues?village=bioche");
    await expect(page.locator(`#issue-${number}`)).toBeVisible({ timeout: 5_000 });
  }).toPass({ timeout: 90_000 });
  const item = page.locator(`#issue-${number}`);
  await expect(item.getByText(place)).toBeVisible();
  await expect(item.getByText("Passed to the authorities")).toBeVisible();
  await expect(item.getByText("SAMPLE Letter to Public Works, 20 Dec")).toBeVisible();
  await expect(item.getByRole("img", { name: `Photo sent with issue ${number}` })).toBeVisible();
  await expect(page.getByText(reporter)).toHaveCount(0);
  await expect(page.getByText("767 555 0177")).toHaveCount(0);

  await page.goto("/villages/bioche");
  await expect(
    page.getByRole("region", { name: "Problems reported here" }).getByText(place),
  ).toBeVisible();
  await expect(page.getByText(reporter)).toHaveCount(0);
});
