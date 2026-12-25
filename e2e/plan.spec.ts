import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// The Plan and About (Prompt 3.2). Plan words come from content/manifesto/*.mdx; linked
// projects come from the SAMPLE e2e data. Runs on the 360x740 phone and on desktop.

const PLAN_TITLES = [
  "Roads, water, power and safety",
  "Fishers and farmers first",
  "Youth, education and sport",
  "Care for our elders",
  "Tourism that pays the village",
  "Quarries as partners",
  "A living community",
  "The Constituency Development Fund",
];

test("/plan shows the eight plans as tiles, in order, with the manifesto around them", async ({
  page,
}) => {
  await page.goto("/plan");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("The Plan");
  await expect(page.getByText("Plan nou")).toHaveAttribute("lang", "acf");
  await expect(page.getByText(/^(Note: )?Draft manifesto$/)).toBeVisible();

  const tiles = page.getByRole("list", { name: "Our plans at a glance" }).getByRole("listitem");
  await expect(tiles).toHaveCount(8);
  for (const [i, title] of PLAN_TITLES.entries()) {
    await expect(tiles.nth(i).getByRole("heading", { level: 3 })).toHaveText(
      `Plan ${i + 1}: ${title}`,
    );
  }
  await expect(
    page.getByRole("link", { name: "See the promises for each community" }),
  ).toHaveAttribute("href", "/plan/villages");
  const main = page.locator("main");
  for (const heading of [
    "What you told us",
    "How our plans fit the UWP's 10 pillars",
    "My promise to you",
  ]) {
    await expect(main.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
  await expect(main.getByText("“Dublanc needs a jetty.”")).toBeVisible();
  await expect(main.getByText(/Together, we will build it\./)).toBeVisible();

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
  await page
    .getByRole("link", { name: /Roads, water, power and safety/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/plan\/roads-water-and-power$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Roads, water, power and safety",
  );
  await expect(page.getByText("Plan 1 of 8")).toBeVisible();

  const main = page.locator("main");
  for (const heading of [
    "The problem, in plain words",
    "What I propose",
    "Jobs and opportunities it creates",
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
  await expect(main.getByText(/Syndicate comes first/)).toBeVisible();
  await expect(main.getByText("A hurricane shelter for Colihaut.")).toBeVisible();
  await expect(main.getByText(/^(Note: )?Draft manifesto$/).filter({ visible: true })).toHaveCount(
    1,
  );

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
    "A living community",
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

test("our four communities: Syndicate grouped in Dublanc, always labelled", async ({ page }) => {
  await page.goto("/plan/villages");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Our four communities");
  await expect(page.locator("main section h2")).toHaveText([
    "Colihaut",
    "Dublanc and Syndicate",
    "Bioche",
  ]);

  const dublanc = page.getByRole("region", { name: "Dublanc and Syndicate" });
  await expect(dublanc.getByText("Syndicate commitment")).toHaveCount(4);
  await expect(page.getByText("Syndicate commitment")).toHaveCount(4);
  await expect(dublanc).toContainText("The old boxing plant was turned into our community centre");

  const colihaut = page.getByRole("region", { name: "Colihaut" });
  await expect(colihaut.getByRole("listitem")).toHaveCount(7);
  await expect(
    colihaut.getByRole("link", { name: /Plan 5: Tourism that pays the village/ }),
  ).toHaveAttribute("href", "/plan/tourism");
  const bioche = page.getByRole("region", { name: "Bioche" });
  await expect(bioche).toContainText("The village where I was raised.");
  await expect(bioche.getByRole("note")).toContainText("Any other local needs");

  await page
    .getByRole("navigation", { name: "Jump to a community" })
    .getByRole("link", { name: "Bioche", exact: true })
    .click();
  await expect(page).toHaveURL(/#bioche$/);
});

test("About: the message from Danphil, the bio, and the vision and values", async ({ page }) => {
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("About Danphil");
  for (const heading of ["A message from Danphil", "About Danphil", "Our vision and values"]) {
    await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
  }
  await expect(page.getByText(/I am not asking you to trust a stranger/)).toBeVisible();
  await expect(page.getByText(/Master's in Project Management/)).toBeVisible();
  await expect(page.getByText("Four communities, one future.")).toBeVisible();
  await expect(page.getByText("Sample text, not final")).toHaveCount(0);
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
