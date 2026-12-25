import { expect, test } from "@playwright/test";

// The frame every public page shares: header and menu, big text, footer, page foot,
// link previews. Runs on the 360x740 phone and on desktop (see playwright.config.ts).

test.describe("header and menu", () => {
  test("shows the name and slogan in the masthead", async ({ page }) => {
    await page.goto("/");
    const header = page.locator("header").first();
    await expect(header.getByRole("link", { name: "Danphil Daniel" })).toBeVisible();
    await expect(header.getByText("Less talk. More service.")).toBeVisible();
  });

  test("phone menu opens, lists every section, and closes after a tap", async ({
    page,
    isMobile,
  }) => {
    test.skip(!isMobile, "the Menu button is for phones");
    await page.goto("/");
    const menu = page.locator("header details");
    await menu.locator("summary").click();
    const nav = menu.getByRole("navigation", { name: "Main menu" });
    for (const label of [
      "Home",
      "The Plan",
      "Projects",
      "Villages",
      "Every Dollar",
      "Events",
      "About",
      "Get involved / Donate",
      "Contact",
    ]) {
      await expect(nav.getByRole("link", { name: label, exact: true })).toBeVisible();
    }
    await expect(nav.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");

    // Every menu link is a comfortable tap target.
    for (const box of await nav
      .getByRole("link")
      .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) {
      expect(box).toBeGreaterThanOrEqual(44);
    }

    await page.keyboard.press("Escape");
    await expect(menu).not.toHaveAttribute("open", "");
  });

  test("wide screens show the menu as tabs with the current page marked", async ({
    page,
    isMobile,
  }) => {
    test.skip(!!isMobile, "tabs are for wide screens");
    await page.goto("/");
    const tabs = page.locator("header").getByRole("navigation", { name: "Main menu" }).last();
    await expect(tabs).toBeVisible();
    await expect(tabs.getByRole("link", { name: "Home" })).toHaveAttribute("aria-current", "page");
    await expect(tabs.getByRole("link", { name: "Every Dollar" })).toHaveAttribute(
      "href",
      "/every-dollar",
    );
  });
});

test("big text is remembered across pages", async ({ page }) => {
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Big text" });
  await expect(toggle).toHaveAttribute("aria-pressed", "false");
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-text", "big");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-text", "big");
  await expect(page.getByRole("button", { name: "Big text" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("no sideways scrolling at 320px, even with big text and the menu open", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/");
  await page.getByRole("button", { name: "Big text" }).click();
  await page.locator("header details summary").click();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("footer has contact, policies, and the separate Fund", async ({ page }) => {
  await page.goto("/");
  const footer = page.locator("footer");
  await expect(footer.getByRole("link", { name: "Send a message" })).toHaveAttribute(
    "href",
    "/contact",
  );
  await expect(footer.getByRole("link", { name: /WhatsApp updates channel/ })).toHaveAttribute(
    "href",
    "https://whatsapp.com/channel/SAMPLE-e2e",
  );
  for (const label of [
    "Privacy",
    "Donation policy",
    "Transparency promise",
    "Terms of use",
    "Accessibility",
  ]) {
    await expect(footer.getByRole("link", { name: label, exact: true })).toBeVisible();
  }
  await expect(footer.getByText(/This site is run by Danphil Daniel/)).toBeVisible();
  const fund = footer.locator('[data-brand="fund"]');
  await expect(fund).toContainText("is separate");
  await expect(fund.getByRole("link", { name: "Visit the Fund" })).toHaveAttribute("href", "/fund");
});

test("no emergency banner while emergency mode is off", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("region", { name: "Emergency notice" })).toHaveCount(0);
});

test("page foot shows Last updated and a WhatsApp share link for this page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText(/^Last updated \d{1,2} \w{3} \d{4}/)).toBeVisible();
  const share = page.getByRole("link", { name: "Share on WhatsApp" });
  const href = await share.getAttribute("href");
  expect(href).toMatch(/^https:\/\/wa\.me\/\?text=/);
  expect(decodeURIComponent(href!.split("text=")[1])).toContain("http://localhost:3100/");
});

test("link previews: Open Graph and Twitter tags with a generated image", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const meta = (selector: string) => page.locator(selector).first().getAttribute("content");
  expect(await meta('meta[property="og:title"]')).toContain("Danphil Daniel");
  expect(await meta('meta[property="og:description"]')).toBeTruthy();
  expect(await meta('meta[property="og:url"]')).toMatch(/^http:\/\/localhost:3100\/?$/);
  expect(await meta('meta[name="twitter:card"]')).toBe("summary_large_image");

  const ogImage = await meta('meta[property="og:image"]');
  expect(ogImage).toBeTruthy();
  const image = await request.get(new URL(ogImage!).pathname + new URL(ogImage!).search);
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(await meta('meta[name="twitter:image"]')).toBeTruthy();
});

test("a missing page explains itself inside the site frame", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page isn't here yet");
  await expect(page.locator("footer")).toBeVisible();
});
