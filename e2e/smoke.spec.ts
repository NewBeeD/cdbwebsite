import { expect, test } from "@playwright/test";

test("home page loads with the slogan", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Danphil Daniel" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Danphil Daniel");
  await expect(page.locator("main").getByText("Less talk. More service.")).toBeVisible();
});

test("home page has no sideways scrolling", async ({ page }) => {
  await page.goto("/");
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("health check responds ok", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect(response.headers()["cache-control"]).toContain("no-store");
  expect((await response.json()).status).toBe("ok");
});

test("pages send security headers and break no CSP rule", async ({ page }) => {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (/Content Security Policy/i.test(msg.text())) violations.push(msg.text());
  });
  const response = await page.goto("/projects");
  const headers = response!.headers();
  expect(headers["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-powered-by"]).toBeUndefined();
  await page.goto("/");
  await page.goto("/every-dollar");
  expect(violations).toEqual([]);
});
