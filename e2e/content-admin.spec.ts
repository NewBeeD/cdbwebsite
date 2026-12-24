import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// Runs after the read-only specs (playwright.config.ts "-writes" projects): it adds projects
// and posts, which would change the counts and "latest" items those specs check.
//
// The content admin from end to end: an editor adds a project with a lead and its
// milestones; the lead (and only the lead) ticks one done with a proof photo and posts news
// with a photo of people, which needs the consent check; the public page shows it all. The
// admin saves the site settings and finds the change in the audit log.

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
function photo(colour = "#7a9a5a"): Promise<Buffer> {
  return sharp({ create: { width: 640, height: 480, channels: 3, background: colour } })
    .withExif({ IFD3: { GPSLatitudeRef: "N", GPSLatitude: "15/1 30/1 0/1" } })
    .jpeg()
    .toBuffer();
}

test("projects: editor sets up, lead ticks a milestone and posts news with consent", async ({
  browser,
}, testInfo) => {
  test.slow();
  const tag = `${testInfo.project.name}-${Date.now()}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const name = `SAMPLE e2e garden ${tag}`;

  // --- The editor adds the project, with the lead, and two milestones ----
  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/projects/new");
  await editor.getByLabel("Project name").fill(name);
  await editor.getByLabel("Colihaut").check();
  await editor.getByLabel("Status").selectOption("in_progress");
  await editor.getByLabel("Summary").fill("SAMPLE: a school garden.");
  await editor.getByLabel("Project lead").selectOption({ label: E2E_USERS.lead.displayName });
  await editor.getByLabel("This is SAMPLE content").check();
  await editor.getByRole("button", { name: "Add project" }).click();
  await expect(editor).toHaveURL(/\/admin\/projects\/sample-e2e-garden-[a-z0-9-]+\?saved=1$/);
  const slug = /projects\/([a-z0-9-]+)\?/.exec(editor.url())![1];

  for (const step of ["Clear the ground", "Plant the beds"]) {
    await editor.getByLabel("New milestone").fill(step);
    await editor.getByRole("button", { name: "Add milestone" }).click();
    await expect(editor.getByText(`Milestone added: ${step}.`)).toBeVisible();
  }
  await expect(editor.getByTestId("progress-explained")).toHaveText(
    "0 of 2 milestones done: Clear the ground (not yet), Plant the beds (not yet)",
  );
  await editor.context().close();

  // --- The lead sees only their project, and ticks a milestone done -----
  const lead = await signIn(browser, E2E_USERS.lead);
  await lead.goto("/admin/projects");
  await expect(lead.getByRole("link", { name })).toBeVisible();
  await expect(lead.getByRole("link", { name: "SAMPLE Bioche court rehab" })).toHaveCount(0);
  await expect(lead.getByRole("link", { name: "Add a project" })).toHaveCount(0);

  // Not their project: sent back. Not their sections: sent back.
  await lead.goto("/admin/projects/sample-e2e-court");
  await expect(lead).toHaveURL(/\/admin\/projects\?denied=edit$/);
  await lead.goto("/admin/content/events");
  await expect(lead).toHaveURL(/\/admin\/content\?denied=edit$/);

  await lead.goto(`/admin/projects/${slug}`);
  await expect(lead.getByRole("heading", { level: 2, name: "Project details" })).toBeVisible();
  await expect(lead.getByRole("button", { name: "Save project" })).toHaveCount(0);
  const first = lead.getByRole("listitem").filter({ hasText: "1. Clear the ground" });
  await first.getByText("Tick done…").click();
  await first.getByText("Add a proof photo (recommended)").click();
  await first.getByLabel("Proof photo").setInputFiles({
    name: "proof.jpg",
    mimeType: "image/jpeg",
    buffer: await photo(),
  });
  await first.getByRole("radio", { name: /No people/ }).check();
  await first.getByRole("button", { name: "Mark “Clear the ground” done" }).click();
  await expect(lead.getByText("Milestone ticked done. The progress bar has moved.")).toBeVisible();
  await expect(lead.getByTestId("progress-explained")).toHaveText(
    "1 of 2 milestones done: Clear the ground \u2713, Plant the beds (not yet)",
  );

  // The stored proof photo has lost its location.
  const proofHref = await lead.getByRole("link", { name: "see it" }).getAttribute("href");
  const stored = await lead.request.get(proofHref!);
  expect(stored.ok()).toBe(true);
  const meta = await sharp(await stored.body()).metadata();
  expect(meta.exif).toBeUndefined();

  // --- The lead posts news about it, with a photo of people ------------
  await lead.getByRole("link", { name: "Write a post about this project" }).click();
  await expect(lead.getByLabel("About which project")).toHaveValue(/[0-9a-f-]{36}/);
  await lead.getByLabel("Title").fill(`SAMPLE: Ground cleared ${tag}`);
  await lead.getByLabel("The post").fill("The **ground** is clear.\n\n- Weeds out\n- Soil turned");
  await lead.getByRole("button", { name: "Publish" }).click();
  await expect(lead).toHaveURL(/\/admin\/content\/updates\/[0-9a-f-]{36}\?saved=published$/);

  const section = lead.getByRole("region", { name: "Photos with this post" });
  await section.getByText("Add a photo", { exact: true }).click();
  await section.getByLabel("Photo", { exact: true }).setInputFiles({
    name: "people.jpg",
    mimeType: "image/jpeg",
    buffer: await photo("#9a5a7a"),
  });
  await section.getByLabel(/Caption/).fill("SAMPLE: volunteers at work");
  await section.getByRole("radio", { name: /Yes, people can be seen/ }).check();
  // The consent check appears, and nothing goes public without it.
  await expect(section.getByText("Consent check: people in this photo")).toBeVisible();
  await section.getByRole("button", { name: "Save photo" }).click();
  await expect(
    section.getByText("A photo of people goes on the website only with their recorded permission."),
  ).toBeVisible();
  await expect(
    section.getByText("Tick the box to confirm you have everyone's permission."),
  ).toBeVisible();

  // The form came back with the answers kept; record the permission and confirm.
  await section.getByLabel("Photo", { exact: true }).setInputFiles({
    name: "people.jpg",
    mimeType: "image/jpeg",
    buffer: await photo("#9a5a7a"),
  });
  await section.getByLabel("Whose permission covers this photo?").selectOption("new");
  await section
    .getByLabel("Names of the people shown")
    .fill("SAMPLE Volunteer A, SAMPLE Volunteer B");
  await section.getByLabel(/I have permission from everyone shown/).check();
  await section.getByRole("button", { name: "Save photo" }).click();
  await expect(
    section.getByText("Photo saved. It shows with the post once the post is published."),
  ).toBeVisible();
  await expect(
    section.getByText(/permission from SAMPLE Volunteer A, SAMPLE Volunteer B is on record/),
  ).toBeVisible();
  await lead.context().close();

  // --- The public page: progress from milestones, the post and its photo
  const visitor = await browser.newPage();
  await visitor.goto(`/projects/${slug}`);
  await expect(visitor.getByRole("meter").first()).toHaveAttribute("aria-valuenow", "50");
  const updates = visitor.locator("#updates");
  await expect(
    updates.getByRole("heading", { name: `SAMPLE: Ground cleared ${tag}` }),
  ).toBeVisible();
  await expect(updates.locator("strong", { hasText: "ground" })).toBeVisible();
  await expect(updates.getByRole("listitem").filter({ hasText: /^Weeds out$/ })).toBeVisible();
  const img = updates.getByRole("img", { name: "SAMPLE: volunteers at work" });
  await expect(img).toBeVisible();
  const src = await img.getAttribute("src");
  // The public file route checks the photo (public, consent standing) and hands out a
  // short-lived signed link.
  const file = await visitor.request.get(src!, { maxRedirects: 0 });
  expect(file.status()).toBe(302);
  expect(file.headers().location).toMatch(/\/storage\/v1\/object\/sign\//);
  // On the page it is a light WebP copy sized for the grid (Prompt 5.2), and the photo's
  // link is still the full-size original.
  expect(src).toMatch(/\?w=480$/);
  expect(await img.getAttribute("srcset")).toContain("?w=960 960w");
  const copy = await visitor.request.get(src!);
  expect(copy.headers()["content-type"]).toBe("image/webp");
  const original = await visitor.request.get(src!.replace(/\?w=\d+$/, ""));
  expect(original.headers()["content-type"]).toBe("image/jpeg");
  // Never the names from the consent record.
  await expect(visitor.getByText("SAMPLE Volunteer A")).toHaveCount(0);
  await visitor.close();
});

test("site settings are the admin's, and every change is in the audit log", async ({
  browser,
}, testInfo) => {
  test.slow();
  // A message that stays unseen while emergency mode is off, different on every run, so the
  // audit log has a change to show.
  const message = `SAMPLE e2e standby message ${testInfo.project.name} ${Date.now()}`;
  const editor = await signIn(browser, E2E_USERS.editor);
  await editor.goto("/admin/settings");
  await expect(editor).toHaveURL(/\/admin\?denied=settings$/);
  await editor.goto("/admin/audit");
  await expect(editor).toHaveURL(/\/admin\?denied=audit$/);
  await editor.context().close();

  const admin = await signIn(browser, E2E_USERS.admin);
  await admin.goto("/admin/settings");
  // Emergency mode needs its message first (and stays off for the other tests).
  await admin.getByRole("radio", { name: /On: show the emergency banner/ }).check();
  await admin.getByLabel("Banner message").fill("");
  await admin.getByLabel("Banner message").evaluate((el) => el.removeAttribute("required"));
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText(/Write the message for the banner/)).toBeVisible();

  await admin.getByRole("radio", { name: /^Off/ }).check();
  await admin.getByLabel("Banner message").fill(message);
  await admin
    .getByLabel("WhatsApp channel or group invite link")
    .fill("https://whatsapp.com/channel/SAMPLE-e2e");
  await admin.getByRole("button", { name: "Save settings" }).click();
  await expect(admin.getByText("Saved. Emergency mode is off.")).toBeVisible();

  await admin.goto("/admin/audit?table=site_settings");
  const rows = admin.getByTestId("audit-rows");
  // The phone and desktop runs save settings at the same time: find this run's change.
  const latest = rows
    .getByRole("listitem")
    .filter({ has: admin.locator("td", { hasText: message }) })
    .first();
  await expect(latest).toContainText("site settings");
  await expect(latest).toContainText(`by ${E2E_USERS.admin.displayName}`);
  await latest.getByText(/What changed/).click();
  await expect(latest.getByRole("cell", { name: message })).toBeVisible();

  // The home page's WhatsApp button uses the saved link.
  await admin.goto("/");
  await expect(admin.getByRole("link", { name: /Join WhatsApp updates/ })).toHaveAttribute(
    "href",
    "https://whatsapp.com/channel/SAMPLE-e2e",
  );
  await admin.context().close();
});
