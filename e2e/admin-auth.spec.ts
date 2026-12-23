import { expect, test, type Page } from "@playwright/test";
import { E2E_PASSWORD, E2E_USERS, type E2EUser } from "./support/config";

// Logins go to the fake Supabase Auth and an in-memory database (see e2e/support/).

async function signIn(page: Page, user: E2EUser, path = "/admin") {
  await page.goto(path);
  await expect(page).toHaveURL(/\/admin\/sign-in/);
  // Type only once the form's script is running: a form sent before that comes back blank.
  await page.waitForLoadState("networkidle");
  await page.getByLabel("Email address").fill(user.email);
  await page.getByLabel("Password").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test.describe("signed out", () => {
  test("a visitor is sent to the sign-in page", async ({ page }) => {
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
    await expect(page.getByRole("heading", { level: 1, name: "Staff sign in" })).toBeVisible();
  });

  test("a deep link remembers where it was going", async ({ page }) => {
    const response = await page.goto("/admin/money");
    expect(response?.url()).toMatch(/\/admin\/sign-in\?next=%2Fadmin%2Fmoney$/);
    await expect(page.getByText("There is no public sign-up")).toBeVisible();
  });

  test("admin pages are not cached or indexed", async ({ request }) => {
    const response = await request.get("/admin/sign-in");
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.text()).toContain('name="robots" content="noindex, nofollow"');
  });
});

test.describe("roles", () => {
  test("an editor sees only their own menu and can't reach money pages", async ({ page }) => {
    await signIn(page, E2E_USERS.editor);
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByTestId("staff-roles")).toHaveText("Editor");

    const menu = page.getByRole("navigation", { name: "Admin sections" });
    await expect(menu.getByRole("link", { name: "News and events" })).toBeVisible();
    await expect(menu.getByRole("link", { name: "Money" })).toHaveCount(0);
    await expect(menu.getByRole("link", { name: "Staff logins" })).toHaveCount(0);

    for (const path of ["/admin/money", "/admin/reports", "/admin/users"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\?denied=/);
      await expect(page.getByText(/isn't part of your role/)).toBeVisible();
    }
  });

  test("a treasurer without two-factor is sent to set it up", async ({ page }) => {
    await signIn(page, E2E_USERS.treasurer, "/admin/money");
    await expect(page).toHaveURL(/\/admin\/two-factor$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Set up two-factor login" }),
    ).toBeVisible();

    // No way round it: every admin page sends them back.
    for (const path of ["/admin", "/admin/money"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/admin\/two-factor$/);
    }
  });

  test("a login with no staff record is turned away", async ({ page }) => {
    await signIn(page, E2E_USERS.outsider);
    await expect(
      page.getByRole("alert").filter({ hasText: "isn't set up for the admin area" }),
    ).toBeVisible();
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
  });

  test("a wrong password is refused", async ({ page }) => {
    await page.goto("/admin/sign-in", { waitUntil: "networkidle" });
    await page.getByLabel("Email address").fill(E2E_USERS.editor.email);
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(
      page.getByRole("alert").filter({ hasText: "don't match a staff login" }),
    ).toBeVisible();
  });

  test("signing out ends the session", async ({ page }) => {
    await signIn(page, E2E_USERS.editor);
    await expect(page).toHaveURL(/\/admin$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/reason=signed-out/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/sign-in$/);
  });
});
