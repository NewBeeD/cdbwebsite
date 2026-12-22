import { expect, test } from "@playwright/test";

// Policy pages (Prompt 3.5): MDX, linked from the footer.

const POLICIES = [
  ["Privacy", "/policies/privacy", "Privacy policy"],
  ["Donation policy", "/policies/donations", "Donation policy"],
  ["Transparency promise", "/policies/transparency", "Transparency promise"],
  ["Terms of use", "/policies/terms", "Terms of use"],
  ["Accessibility", "/policies/accessibility", "Accessibility statement"],
] as const;

test("the footer links to every policy", async ({ page }) => {
  await page.goto("/");
  const footer = page.getByRole("contentinfo");
  for (const [label, href] of POLICIES) {
    await expect(footer.getByRole("link", { name: label, exact: true })).toHaveAttribute(
      "href",
      href,
    );
  }
});

for (const [, href, title] of POLICIES) {
  test(`${title} opens, marked as sample text, with a date`, async ({ page }) => {
    await page.goto(href);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
    await expect(page.getByText("Sample text, not final")).toBeVisible();
    await expect(page.getByText(/^Last updated \d/)).toBeVisible();
  });
}

test("the donation policy leaves its limits visibly blank", async ({ page }) => {
  await page.goto("/policies/donations");
  await expect(page.getByText("Anonymous gifts are accepted up to EC$___.")).toBeVisible();
  await expect(page.getByText(/over EC\$___ is reviewed by the second approver/)).toBeVisible();
});

test("lists every policy", async ({ page }) => {
  await page.goto("/policies");
  for (const [, href, title] of POLICIES) {
    await expect(
      page.getByRole("main").getByRole("link", { name: new RegExp(title) }),
    ).toHaveAttribute("href", href);
  }
});

test("an unknown policy is not found", async ({ page }) => {
  await page.goto("/policies/nope");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("This page isn't here yet");
});

test("the new pages read well at 320px", async ({ page, isMobile }) => {
  test.skip(!isMobile, "phone only");
  await page.setViewportSize({ width: 320, height: 640 });
  for (const path of ["/events", "/contact", "/donate", "/policies/donations"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow, path).toBeLessThanOrEqual(0);
  }
});
