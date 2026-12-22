import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// The Plan and About (Prompt 3.2). Plan words come from content/manifesto/*.mdx; linked
// projects come from the SAMPLE e2e data. Runs on the 360x740 phone and on desktop.

const PLAN_TITLES = [
  "Constituency Development Fund",
  "Fishers and farmers first",
  "Youth, education and sport",
  "Roads, water, power and safety",
  "Care for elders",
  "Community life",
  "Partnership with the quarry and mining companies",
];

test("/plan shows the seven plans as tiles, in order, with the downloads", async ({ page }) => {
  await page.goto("/plan");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Plan");
  await expect(page.getByText("Plan nou")).toHaveAttribute("lang", "acf");
  await expect(page.getByText("Sample text, not final")).toBeVisible();

  const tiles = page.getByRole("list", { name: "The seven plans" }).getByRole("listitem");
  await expect(tiles).toHaveCount(7);
  for (const [i, title] of PLAN_TITLES.entries()) {
    await expect(tiles.nth(i).getByRole("heading", { level: 2 })).toHaveText(
      `Plan ${i + 1}: ${title}`,
    );
  }
  await expect(page.getByRole("link", { name: "See the promises by village" })).toHaveAttribute(
    "href",
    "/plan/villages",
  );

  for (const [name, href] of [
    ["The full manifesto", "/docs/manifesto.pdf"],
    ["The brochure", "/docs/brochure.pdf"],
  ]) {
    const link = page.getByRole("link", { name: new RegExp(name) });
    await expect(link).toHaveAttribute("href", href);
    const file = await page.request.get(href);
    expect(file.ok()).toBe(true);
    expect(file.headers()["content-type"]).toContain("application/pdf");
  }
});

test("a plan page follows the plan's structure, with change history and a date", async ({
  page,
}) => {
  await page.goto("/plan");
  await page.getByRole("link", { name: /Roads, water, power and safety/ }).click();
  await expect(page).toHaveURL(/\/plan\/roads-water-and-power$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Roads, water, power and safety",
  );
  await expect(page.getByText("Plan 4 of 7")).toBeVisible();

  const main = page.locator("main");
  for (const heading of [
    "The problem, in plain words",
    "What I propose",
    "Who benefits",
    "How it will be paid for",
    "What I can do now, and what needs government",
    "Linked projects",
    "Change history",
  ]) {
    await expect(main.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
  await expect(
    main.getByRole("heading", { level: 3, name: "What needs government" }),
  ).toBeVisible();
  await expect(main.getByRole("note").first()).toContainText("To do");

  const history = page.getByRole("region", { name: "Change history" });
  await expect(history.locator("li time").first()).toHaveAttribute("datetime", "2026-12-22");
  await expect(main.getByText(/^Last changed/)).toContainText("22 Dec 2026");
  await expect(page.getByText(/^Last updated/).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /Share on WhatsApp/ }).last()).toBeVisible();
});

test("linked projects come from the tracker, with bars, actions and hold reasons", async ({
  page,
}) => {
  await page.goto("/plan/roads-water-and-power");
  const linked = page.getByRole("region", { name: "Linked projects" });
  const cards = linked.getByRole("listitem");
  await expect(cards).toHaveCount(2);
  // Advocating comes before on hold; neither has a bar.
  await expect(cards.first()).toContainText(SAMPLE_NAMES.electricity);
  await expect(cards.first().getByText(/actions taken, last one/)).toBeVisible();
  await expect(cards.nth(1).getByText(`: ${SAMPLE_NAMES.pausedReason}`)).toBeVisible();

  await page.goto("/plan/youth-and-sport");
  const court = page.getByRole("region", { name: "Linked projects" }).getByRole("listitem");
  await expect(court).toHaveCount(1);
  await expect(court.getByRole("meter")).toHaveAttribute("aria-valuenow", "25");

  // The Fund's own project says its money is in the Fund's books.
  await page.goto("/plan/constituency-development-fund");
  const fund = page.getByRole("region", { name: "Linked projects" });
  await expect(fund.getByRole("listitem")).toContainText(SAMPLE_NAMES.fundProject);
  await expect(fund).toContainText("own books, separate from the campaign");

  // A plan with nothing in the tracker says so.
  await page.goto("/plan/care-for-elders");
  await expect(page.getByText("No projects under this plan yet")).toBeVisible();
});

test("plan pages have their own link preview", async ({ page, request }) => {
  await page.goto("/plan/community-life");
  const og = await page.locator('meta[property="og:image"]').first().getAttribute("content");
  expect(og).toContain("/plan/community-life/opengraph-image");
  const url = new URL(og!);
  const image = await request.get(url.pathname + url.search);
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toBe("image/png");
  expect(await page.locator('meta[property="og:title"]').first().getAttribute("content")).toContain(
    "Community life",
  );
});

test("an unknown plan shows the not-found page, once, and is kept out of search", async ({
  page,
}) => {
  // With Cache Components the shell is sent before the page checks the slug, so the HTTP
  // status may be 200 (a "soft 404"); Next.js then marks the page noindex.
  await page.goto("/plan/no-such-plan");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page isn't here yet");
  await expect(page.locator("footer")).toHaveCount(1);
  await expect(page.locator("main")).toHaveCount(1);
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute("content", /noindex/);
});

test("promises by village: grouped, Syndicate always labelled", async ({ page }) => {
  await page.goto("/plan/villages");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Promises by village");
  const headings = page.locator("main section h2");
  await expect(headings).toHaveText(["Dublanc (including Syndicate)", "Colihaut", "Bioche"]);

  const dublanc = page.getByRole("region", { name: "Dublanc (including Syndicate)" });
  for (const title of ["Electricity for Syndicate", "Roads in Syndicate"]) {
    await expect(dublanc.getByRole("listitem").filter({ hasText: title })).toContainText(
      "Syndicate commitment",
    );
  }
  await expect(dublanc.getByText("Syndicate commitment")).toHaveCount(2);
  await expect(page.getByText("Syndicate commitment")).toHaveCount(2);

  const colihaut = page.getByRole("region", { name: "Colihaut" });
  await expect(colihaut.getByRole("listitem")).toHaveCount(5);
  await expect(colihaut).toContainText("Au-Piton and Awoze irrigation");
  const bioche = page.getByRole("region", { name: "Bioche" });
  await expect(bioche).toContainText("The Paradise Hill back road");
  await expect(bioche).toContainText("Reviving the St. Peters Fisheries Cooperative");

  await page.getByRole("link", { name: "Bioche", exact: true }).click();
  await expect(page).toHaveURL(/#bioche$/);
});

test("About: SAMPLE bio with every claim marked to confirm", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About Danphil");
  await expect(page.getByText("Sample text, not final")).toBeVisible();
  for (const heading of [
    "My story",
    "Serving the community",
    "Why I am doing this",
    "What I stand for",
  ]) {
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
  const claim = page.locator("main span", { hasText: /^raised in Bioche/ }).first();
  await expect(claim).toContainText("To confirm");
  expect(await page.getByText("(still to be confirmed)").count()).toBeGreaterThanOrEqual(9);
  await expect(page.getByText("Here to serve, not to be served.").first()).toBeVisible();
});

test("plan and about pages read well at 320px with big text", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 320, height: 640 });
  const overflow = () =>
    page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
  for (const path of ["/plan", "/plan/roads-water-and-power", "/plan/villages", "/about"]) {
    await page.goto(path);
    expect(await overflow(), path).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Big text" }).click();
    expect(await overflow(), `${path} (big text)`).toBeLessThanOrEqual(0);
    await page.getByRole("button", { name: "Big text" }).click();
  }
});
