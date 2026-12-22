import { expect, test } from "@playwright/test";
import { SAMPLE_NAMES } from "./support/sample-public-data";

// Donate (Prompt 3.5), on the SAMPLE e2e data. Online payments are off (no provider yet).

test("gives to the campaign by default, with bank transfer and cash instructions", async ({
  page,
}) => {
  await page.goto("/donate");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Give, and see where it goes");

  const choose = page.getByRole("region", { name: "Step 1: What is your gift for?" });
  await expect(choose.getByRole("link", { name: /The campaign/ })).toHaveAttribute(
    "aria-current",
    "true",
  );

  const how = page.getByRole("region", { name: "Step 2: How to give to the campaign" });
  await expect(how.getByRole("heading", { name: "By bank transfer" })).toBeVisible();
  await expect(how.getByText("CAMPAIGN", { exact: true })).toBeVisible();
  await expect(
    how.getByText(/bank details for the campaign's account are being confirmed/),
  ).toBeVisible();
  await expect(how.getByRole("heading", { name: "Cash, with a receipt" })).toBeVisible();
  await expect(how.getByText("Never give cash without one.")).toBeVisible();
  await expect(how.getByText(/Online giving is coming/)).toBeVisible();
  await expect(how.getByRole("button", { name: /Continue to/ })).toHaveCount(0);

  await expect(page.getByRole("link", { name: "Read the full donation policy" })).toHaveAttribute(
    "href",
    "/policies/donations",
  );
});

test("offers open projects only, and a project choice can be shared", async ({ page }) => {
  await page.goto("/donate");
  const choose = page.getByRole("region", { name: "Step 1: What is your gift for?" });
  await expect(choose.getByRole("link", { name: new RegExp(SAMPLE_NAMES.paused) })).toHaveCount(0);
  await expect(
    choose.getByRole("link", { name: new RegExp(SAMPLE_NAMES.electricity) }),
  ).toHaveCount(0);
  await expect(
    choose.getByRole("link", { name: new RegExp(SAMPLE_NAMES.fundProject) }),
  ).toHaveCount(0);

  await choose.getByRole("link", { name: new RegExp(SAMPLE_NAMES.court) }).click();
  await expect(page).toHaveURL(/\/donate\?for=sample-e2e-court#how$/);
  const how = page.getByRole("region", { name: `Step 2: How to give to ${SAMPLE_NAMES.court}` });
  await expect(how.getByText("PROJECT SAMPLE-E2E", { exact: true })).toBeVisible();
  await expect(how.getByText(/bank details for project gifts/)).toBeVisible();
});

test("an unknown project falls back to the campaign", async ({ page }) => {
  await page.goto("/donate?for=no-such-project");
  await expect(
    page.getByRole("region", { name: "Step 2: How to give to the campaign" }),
  ).toBeVisible();
});
