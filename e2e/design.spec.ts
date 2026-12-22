import { expect, test } from "@playwright/test";

// E2E runs against the production build, where the design page must not exist.
test("design page is blocked in production", async ({ request }) => {
  const response = await request.get("/design");
  expect(response.status()).toBe(404);
});
