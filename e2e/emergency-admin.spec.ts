import { expect, test, type Browser, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// Runs after the read-only specs, one file at a time (playwright.config.ts "-writes"): it
// switches emergency mode on, which puts a banner on every page, then off again.
//
// Emergency mode from end to end: an editor keeps the emergency page's lists and sets up
// the Relief project; the admin switches emergency mode on (banner, and Emergency first in
// the menu); a family's "Check on someone" request reaches a volunteer, and only the admin
// and volunteers can open that list.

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

const tagFor = (name: string) => `${name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");

test("an editor keeps the emergency page and sets up relief", async ({ browser }, testInfo) => {
  test.slow();
  const road = `SAMPLE e2e road ${tagFor(testInfo.project.name)}`;
  const editor = await signIn(browser, E2E_USERS.editor);

  await editor.goto("/admin/emergency");
  await editor.getByRole("link", { name: "Add road" }).click();
  await expect(editor).toHaveURL(/\/admin\/emergency\/new\?kind=road$/);
  await editor.getByLabel("Village").selectOption("dublanc");
  await editor.getByLabel("Name").fill(road);
  await editor.getByLabel("Status now").selectOption("closed");
  await editor.getByLabel("Details (optional)").fill("SAMPLE text. Tree across the road.");
  await editor.getByRole("button", { name: "Add to the emergency page" }).click();
  await expect(editor.getByText("Added. The emergency page shows it now.")).toBeVisible();

  // Roads change by the hour in a storm: one step from the list.
  const row = editor.getByRole("listitem").filter({ hasText: road });
  await row.getByLabel(`Status of ${road}`).selectOption("limited");
  await row.getByRole("button", { name: `Save status of ${road}` }).click();
  await expect(row.getByText("Status saved.")).toBeVisible();

  // The Relief project: restricted books, linked from the emergency page.
  const setUp = editor.getByRole("button", { name: "Set up the Relief project" });
  if (await setUp.isVisible()) {
    await setUp.click();
    await expect(editor.getByText("The Relief project is set up.", { exact: false })).toBeVisible();
  }
  await expect(editor.getByRole("region", { name: "Relief gifts" })).toContainText("is set up");

  const visitor = await browser.newPage({ javaScriptEnabled: false });
  await visitor.goto("/emergency");
  await expect(visitor.locator("li", { hasText: road })).toContainText("Passable with care");
  await expect(visitor.getByRole("heading", { name: "Give to relief" })).toBeVisible();
  await expect(visitor.getByRole("link", { name: "How to give to relief" })).toHaveAttribute(
    "href",
    "/donate?for=relief",
  );
  await visitor.close();

  // Volunteers and other roles never reach the editing screens.
  await editor.goto("/admin/checks");
  await expect(editor).toHaveURL(/\/admin\?denied=checks$/);
  await editor.context().close();
});

test("emergency mode: banner on every page and Emergency first in the menu", async ({
  browser,
}, testInfo) => {
  test.slow();
  const message = `SAMPLE e2e storm warning ${tagFor(testInfo.project.name)}`;
  const admin = await signIn(browser, E2E_USERS.admin);
  const visitor = await browser.newPage();
  try {
    await admin.goto("/admin/settings");
    await admin.getByRole("radio", { name: /On: show the emergency banner/ }).check();
    await admin.getByLabel("Banner message").fill(message);
    await admin.getByRole("button", { name: "Save settings" }).click();
    await expect(admin.getByText(/Saved\. Emergency mode is ON/)).toBeVisible();

    await visitor.goto("/projects");
    const banner = visitor.getByRole("region", { name: "Emergency notice" });
    await expect(banner).toContainText(message);
    await expect(
      banner.getByRole("link", { name: "Shelters, emergency numbers, roads and supplies" }),
    ).toHaveAttribute("href", "/emergency");
    const firstItem = visitor.locator('nav[aria-label="Main menu"]').first().locator("a").first();
    await expect(firstItem).toHaveText("Emergency");
    await expect(firstItem).toHaveAttribute("href", "/emergency");

    // The emergency page carries the message too, with JavaScript off.
    const plain = await browser.newPage({ javaScriptEnabled: false });
    await plain.goto("/emergency");
    await expect(plain.getByRole("region", { name: "Emergency notice" })).toContainText(message);
    await plain.close();
  } finally {
    // Off again, for everything that runs after.
    await admin.goto("/admin/settings");
    await admin.getByRole("radio", { name: /^Off/ }).check();
    await admin.getByRole("button", { name: "Save settings" }).click();
    await expect(admin.getByText("Saved. Emergency mode is off.")).toBeVisible();
  }
  await visitor.goto("/projects");
  await expect(visitor.getByRole("region", { name: "Emergency notice" })).toHaveCount(0);
  await expect(
    visitor.locator('nav[aria-label="Main menu"]').first().locator("a").first(),
  ).toHaveText("Home");
  await visitor.close();
  await admin.context().close();
});

test("a family's request reaches a volunteer, who records what they found", async ({
  browser,
}, testInfo) => {
  test.slow();
  const who = `SAMPLE Grandpa ${tagFor(testInfo.project.name)}`;

  // The family, abroad, with JavaScript off.
  const family = await browser.newPage({ javaScriptEnabled: false });
  await family.goto("/emergency");
  await family.getByLabel("Name of the person to check on").fill(who);
  await family.getByLabel("Their village").selectOption("colihaut");
  await family.getByLabel("Where to find them").fill("SAMPLE text. Top of the hill.");
  await family.getByLabel("Your name").fill("SAMPLE Grandson");
  await family.getByLabel("Your phone, WhatsApp number or email").fill("grandson@example.test");
  await family.getByRole("button", { name: "Send the request" }).click();
  await expect(family.getByText("Your request has reached our volunteers.")).toBeVisible();
  await family.close();

  const volunteer = await signIn(browser, E2E_USERS.volunteer);
  await expect(volunteer.getByRole("link", { name: /“Check on someone” request/ })).toBeVisible();
  await volunteer.goto("/admin/checks");
  const card = volunteer.getByRole("article").filter({ hasText: who });
  await expect(card).toContainText("SAMPLE text. Top of the hill.");
  await expect(card).toContainText("grandson@example.test");
  // Volunteers answer; only the admin deletes.
  await expect(card.getByText(/Delete this request/)).toHaveCount(0);
  await card.getByRole("radio", { name: "Needs help" }).check();
  // Needing help needs a note (the box becomes required).
  await card.getByLabel("What help do they need?").fill("SAMPLE text. Roof damage; needs a tarp.");
  await card.getByRole("button", { name: "Save what you found" }).click();
  // It moves to the "Checked" list, signed by the volunteer.
  const checked = volunteer.getByRole("region", { name: /^Checked/ });
  const answered = checked.getByRole("article").filter({ hasText: who });
  await expect(answered).toContainText("Needs help");
  await expect(answered).toContainText(`by ${E2E_USERS.volunteer.displayName}`);
  await expect(volunteer.getByRole("link", { name: "Emergency page" })).toHaveCount(0);
  await volunteer.context().close();

  const admin = await signIn(browser, E2E_USERS.admin);
  await admin.goto("/admin/checks");
  const own = admin.getByRole("article").filter({ hasText: who });
  await own.getByText("Delete this request…").click();
  await own.getByRole("button", { name: "Yes, delete this request" }).click();
  await expect(admin.getByText("Request deleted.")).toBeVisible();
  await expect(admin.getByText(who)).toHaveCount(0);
  await admin.context().close();
});
