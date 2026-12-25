import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// News and updates (Prompt 7.3), read only: the list, its filters in the URL, one post's
// page, and a Facebook video that loads only when tapped. Sign-ups are in
// news-signup.spec.ts (a "-writes" project: the rate limit is shared).

test("the list shows published posts, newest first, and never a draft", async ({ page }) => {
  const res = await page.goto("/news");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("News and updates");
  const posts = page.getByRole("region", { name: "News posts" });
  const titles = posts.getByRole("heading", { level: 2 });
  await expect(titles.first()).toHaveText(SAMPLE_NAMES.update);
  await expect(posts.getByRole("heading", { name: SAMPLE_NAMES.videoUpdate })).toBeVisible();
  await expect(posts.getByText(SAMPLE_NAMES.draftUpdate)).toHaveCount(0);
  await expect(posts.locator("article", { hasText: SAMPLE_NAMES.videoUpdate })).toContainText(
    "Has a video",
  );
  // The list is light: no video player and no Facebook anything until a post is opened.
  await expect(page.locator("iframe")).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Share on WhatsApp/ }).first()).toBeVisible();
  await expect(page.getByText(/Last updated/).first()).toBeVisible();
});

test("filters by village and project live in the URL", async ({ page }) => {
  await page.goto("/news?village=dublanc");
  const posts = page.getByRole("region", { name: "News posts" });
  await expect(page.getByRole("status").filter({ hasText: "post" })).toContainText(
    "in Dublanc (including Syndicate)",
  );
  await expect(posts.getByRole("heading", { name: SAMPLE_NAMES.videoUpdate })).toBeVisible();
  await expect(posts.getByRole("heading", { name: SAMPLE_NAMES.update })).toHaveCount(0);

  // A post's project tag opens that project's news.
  await page.goto("/news");
  await posts
    .locator("article", { hasText: SAMPLE_NAMES.update })
    .getByRole("link", { name: /Project:/ })
    .click();
  await expect(page).toHaveURL(/\/news\?project=sample-e2e-court$/);
  await expect(posts.getByRole("heading", { name: SAMPLE_NAMES.update })).toBeVisible();
  await expect(posts.getByRole("heading", { name: SAMPLE_NAMES.videoUpdate })).toHaveCount(0);
});

test("a post's page loads its Facebook video only when tapped", async ({ page }) => {
  const facebook: string[] = [];
  // Never reach the real Facebook from tests; just record that the player was asked for.
  await page.route(/facebook\.com/, (route) => {
    facebook.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "text/html", body: "<p>video</p>" });
  });
  const res = await page.goto("/news/sample-e2e-baker");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(SAMPLE_NAMES.videoUpdate);
  await expect(page.locator("strong", { hasText: "Fresh bread" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Or watch it on Facebook" })).toHaveAttribute(
    "href",
    SAMPLE_NAMES.videoUrl,
  );
  await expect(page.locator("iframe")).toHaveCount(0);
  expect(facebook).toEqual([]);

  await page.getByRole("button", { name: "Play the video" }).click();
  const player = page.locator(`iframe[title="Video: ${SAMPLE_NAMES.videoUpdate}"]`);
  await expect(player).toHaveAttribute(
    "src",
    /^https:\/\/www\.facebook\.com\/plugins\/video\.php\?/,
  );
  await expect.poll(() => facebook.length).toBeGreaterThan(0);

  await expect(page.getByRole("link", { name: /Share on WhatsApp/ }).first()).toBeVisible();
});

test("a draft or unknown post is not found", async ({ page }) => {
  await page.goto("/news/sample-e2e-draft");
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText(SAMPLE_NAMES.draftUpdate);
  await expect(page.getByText(SAMPLE_NAMES.draftUpdate)).toHaveCount(0);
});

test("the home page links its latest update to the news", async ({ page }) => {
  await page.goto("/");
  const update = page.getByRole("region", { name: "Latest update" });
  await expect(update.getByRole("link", { name: SAMPLE_NAMES.update })).toHaveAttribute(
    "href",
    "/news/sample-e2e-fence",
  );
  await expect(update.getByRole("link", { name: /All news/ })).toHaveAttribute("href", "/news");
});

test("the sign-up needs the consent tick and says what to fix", async ({ page }) => {
  await page.goto("/news");
  const form = page.getByRole("complementary", { name: "Get the news" });
  // Only the box for the way chosen shows (email first).
  await expect(form.getByLabel("Your email address")).toBeVisible();
  await expect(form.getByLabel("Your WhatsApp number")).toBeHidden();
  await form.getByRole("radio", { name: "On WhatsApp" }).check();
  await expect(form.getByLabel("Your WhatsApp number")).toBeVisible();
  await expect(form.getByLabel("Your email address")).toBeHidden();

  await form.getByLabel("Your WhatsApp number").fill("767 555 0199");
  await form.getByRole("button", { name: "Sign up" }).click();
  await expect(form.getByText("Tick the box to say yes.")).toBeVisible();
  await expect(form.getByLabel("Your WhatsApp number")).toHaveValue("767 555 0199");
});
