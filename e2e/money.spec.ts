import { expect, test, type Browser, type Page } from "@playwright/test";
import sharp from "sharp";
import { E2E_PASSWORD, E2E_TOTP_CODE, E2E_USERS, type E2EUser } from "./support/config";

// The money flow from end to end, as two different people: the bookkeeper (treasurer)
// enters money out with a receipt, redacts it, and can't approve their own entry; the board
// member approves it; the bookkeeper corrects it; the board member approves the correction;
// the public page shows both, linked. Fund money, so the campaign totals other tests check
// stay as they are (and the Fund's rule, a board member approves, is exercised too).

async function signIn(browser: Browser, user: E2EUser): Promise<Page> {
  const context = await browser.newContext();
  const page = await context.newPage();
  // Under load the form can be sent before its script has started; then try again.
  await page.goto("/admin/sign-in", { waitUntil: "networkidle" });
  await expect(async () => {
    if (/\/admin\/sign-in/.test(page.url())) {
      await page.getByLabel("Email address").fill(user.email);
      await page.getByLabel("Password").fill(E2E_PASSWORD);
      await page.getByRole("button", { name: "Sign in" }).click();
    }
    await expect(page).toHaveURL(/\/admin\/two-factor/, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  await page.waitForLoadState("networkidle");
  await expect(async () => {
    if (/\/admin\/two-factor/.test(page.url())) {
      await page.getByLabel("6-digit code").fill(E2E_TOTP_CODE);
      await page.getByRole("button", { name: "Continue" }).click();
    }
    await expect(page).toHaveURL(/\/admin(\?|$)/, { timeout: 10_000 });
  }).toPass({ timeout: 60_000 });
  return page;
}

/** A receipt photo that carries a GPS position and a camera name in its EXIF. */
function receiptPhoto(): Promise<Buffer> {
  return sharp({ create: { width: 600, height: 800, channels: 3, background: "#ffffff" } })
    .withExif({
      IFD0: { Make: "SAMPLE Camera" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "15/1 30/1 0/1" },
    })
    .jpeg()
    .toBuffer();
}

test("money out: enter, redact, refuse self-approval, approve, correct, publish", async ({
  browser,
}, testInfo) => {
  test.slow();
  const tag = `${testInfo.project.name}-${Date.now()}`;
  const description = `SAMPLE e2e sound hire ${tag}`;
  const payee = `SAMPLE e2e Sound Co ${tag}`;

  // --- The bookkeeper enters it -------------------------------------------
  const keeper = await signIn(browser, E2E_USERS.bookkeeper);
  await keeper.goto("/admin/money/new");
  await keeper.getByRole("radio", { name: /Money out/ }).check();
  await keeper.getByLabel("Books").selectOption("fund");
  await keeper.getByLabel("What it was for").fill(description);
  await keeper.getByLabel("Amount in EC$").fill("320");
  await expect(keeper.getByTestId("ec-amount")).toHaveText("Recorded as EC$320.00");
  await keeper.getByLabel("Spent on").selectOption("events");
  await keeper.getByRole("radio", { name: /A business/ }).check();
  await keeper.getByLabel("Name of who was paid").fill(payee);
  await keeper.getByLabel(/Receipt photo/).setInputFiles({
    name: "receipt.jpg",
    mimeType: "image/jpeg",
    buffer: await receiptPhoto(),
  });
  await keeper.getByRole("button", { name: /Save entry/ }).click();

  await expect(keeper).toHaveURL(/\/admin\/money\/entries\/\d+\?saved=1$/);
  const number = Number(/entries\/(\d+)/.exec(keeper.url())![1]);
  await expect(keeper.getByRole("heading", { level: 1 })).toHaveText(`Entry #${number}: money out`);

  // The stored original has no location or camera details left in it.
  const originalHref = await keeper
    .getByRole("link", { name: /See the original/ })
    .getAttribute("href");
  const stored = await keeper.request.get(originalHref!);
  expect(stored.ok()).toBe(true);
  const meta = await sharp(await stored.body()).metadata();
  expect(meta.exif).toBeUndefined();

  // Their own entry: no approve button, and it says why.
  const blockers = keeper.getByTestId("approval-blockers");
  await expect(blockers).toContainText("You made this entry, so someone else must approve it.");
  await expect(blockers).toContainText("Its receipt needs redacting first.");
  await expect(keeper.getByRole("button", { name: /^Approve entry/ })).toHaveCount(0);
  await expect(keeper.getByRole("link", { name: /^Edit/ })).toHaveCount(0);

  // --- Redact the receipt ------------------------------------------------
  await keeper.getByRole("link", { name: "Redact this receipt" }).click();
  await expect(keeper.getByRole("heading", { level: 1 })).toContainText("Redact the receipt");
  const frame = keeper.getByTestId("redaction-frame");
  await expect(frame.locator("img")).toBeVisible();
  await expect(frame).toHaveAttribute("data-ready", "true");
  if (testInfo.project.name === "phone") {
    await keeper.getByRole("button", { name: "Add a box" }).click();
  } else {
    // Draw near the top of the photo, which is taller than the window.
    await frame.scrollIntoViewIfNeeded();
    const box = (await frame.boundingBox())!;
    await keeper.mouse.move(box.x + box.width * 0.2, box.y + 40);
    await keeper.mouse.down();
    await keeper.mouse.move(box.x + box.width * 0.8, box.y + 120, { steps: 5 });
    await keeper.mouse.up();
  }
  await expect(keeper.getByTestId("box-count")).toHaveText("1 box");
  await keeper.getByLabel("I checked the whole receipt").check();
  await keeper.getByRole("button", { name: "Save the redacted copy" }).click();
  await expect(keeper).toHaveURL(new RegExp(`/admin/money/entries/${number}\\?redacted=1$`));
  await expect(keeper.getByText("Redacted copy saved.")).toBeVisible();
  await expect(keeper.getByTestId("approval-blockers")).not.toContainText("needs redacting");
  await expect(keeper.getByRole("button", { name: /^Approve entry/ })).toHaveCount(0);

  // Not public yet: pending entries never reach the public page.
  const visitor = await browser.newPage();
  await visitor.goto("/every-dollar?books=fund");
  await expect(visitor.getByText(description)).toHaveCount(0);

  // --- A board member approves it -----------------------------------------
  const board = await signIn(browser, E2E_USERS.checker);
  await board.goto("/admin/money");
  await expect(
    board.getByRole("link", { name: `#${number}` }),
    "the entry is in the board member's queue",
  ).toBeVisible();
  await board.goto(`/admin/money/entries/${number}`);
  await expect(board.getByRole("img", { name: /Redacted copy of receipt 1/ })).toBeVisible();
  await board.getByRole("button", { name: `Approve entry #${number}` }).click();
  await expect(board.getByText(`Entry #${number} approved.`)).toBeVisible();
  // A board member doesn't keep the books, so there is no correction button for them.
  await expect(board.getByRole("link", { name: "Correct this entry" })).toHaveCount(0);

  // --- The bookkeeper corrects it -----------------------------------------
  await keeper.goto(`/admin/money/entries/${number}`);
  await expect(keeper.getByText("Approved. It shows on the public")).toBeVisible();
  await keeper.getByRole("link", { name: "Correct this entry" }).click();
  await keeper.getByLabel("The right amount in EC$").fill("275");
  await expect(keeper.getByTestId("adjustment")).toHaveText(
    "The correction entry will be −EC$45.00.",
  );
  await keeper.getByLabel("What was wrong").fill(`SAMPLE e2e: receipt says EC$275 ${tag}`);
  await keeper.getByRole("button", { name: /Save the correction/ }).click();
  await expect(keeper).toHaveURL(/\/admin\/money\/entries\/\d+\?saved=1$/);
  const fix = Number(/entries\/(\d+)/.exec(keeper.url())![1]);
  expect(fix).toBeGreaterThan(number);
  await expect(keeper.getByText(`This corrects entry #${number}.`)).toBeVisible();
  await expect(keeper.getByRole("button", { name: /^Approve entry/ })).toHaveCount(0);

  await board.goto(`/admin/money/entries/${fix}`);
  await board.getByRole("button", { name: `Approve entry #${fix}` }).click();
  await expect(board.getByText(`Entry #${fix} approved.`)).toBeVisible();

  // --- The public page shows both, linked ---------------------------------
  await visitor.goto("/every-dollar?books=fund");
  const row = visitor.locator(`#entry-${number}`);
  await expect(row).toContainText(description);
  await expect(row).toContainText(payee);
  await expect(row.getByRole("link", { name: `entry #${fix}` })).toBeVisible();
  const fixRow = visitor.locator(`#entry-${fix}`);
  await expect(fixRow.getByRole("link", { name: `Corrects entry #${number}` })).toBeVisible();

  // The receipt shown in public is the redacted copy, served through /files/<id>.
  const receiptHref = await row.getByRole("link", { name: /See receipt/ }).getAttribute("href");
  expect(receiptHref).toMatch(/^\/files\//);
  expect(receiptHref).not.toBe(originalHref!.replace("/admin", ""));
  const publicReceipt = await visitor.request.get(receiptHref!);
  expect(publicReceipt.ok()).toBe(true);
  expect(publicReceipt.headers()["content-type"]).toContain("image/jpeg");
  // The original is never public.
  const original = await visitor.request.get(originalHref!.replace("/admin", ""));
  expect(original.status()).toBe(404);
});

test("a board member can't add money, and the add page sends them back", async ({ browser }) => {
  const board = await signIn(browser, E2E_USERS.checker);
  await board.goto("/admin/money");
  await expect(board.getByRole("link", { name: "Add money in or out" })).toHaveCount(0);
  await board.goto("/admin/money/new");
  await expect(board).toHaveURL(/\/admin\/money\?denied=entry$/);
  await expect(board.getByText("Adding money entries isn't part of your role.")).toBeVisible();
});
