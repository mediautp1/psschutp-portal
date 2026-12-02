import { expect, test } from "@playwright/test";

test("hello page shows the club name and switches language", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Hello PSSCHUTP" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "ms");

  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
