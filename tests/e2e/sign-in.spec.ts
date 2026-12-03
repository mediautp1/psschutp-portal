import { expect, test } from "@playwright/test";

// Signed-out visitors: every page leads to the sign-in screen, which only offers Google.

test("signed-out visitors are sent to the sign-in page", async ({ page }) => {
  for (const path of [
    "/",
    "/profile",
    "/admin/members",
    "/onboarding",
    "/attendance/scan?c=abc",
    "/points",
    "/admin/sessions",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
  await expect(page.getByRole("heading", { name: "Portal PSSCHUTP" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Teruskan dengan Google" })).toBeVisible();
  await expect(page.getByRole("button", { name: /Microsoft/ })).toHaveCount(0);
});

test("language switches to English and back", async ({ page }) => {
  await page.goto("/sign-in");
  await expect(page.locator("html")).toHaveAttribute("lang", "ms");
  await page.getByRole("button", { name: /English/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await page.getByRole("button", { name: /Bahasa Melayu/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ms");
});

test("Continue with Google goes to Google's sign-in", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByRole("button", { name: "Teruskan dengan Google" }).click();
  await page.waitForURL(/accounts\.google\.com/);
  expect(page.url()).toContain("accounts.google.com");
});
