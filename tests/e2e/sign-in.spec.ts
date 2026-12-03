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
    "/club?tab=directory",
    "/admin/posts/new",
    "/posts/00000000-0000-4000-8000-000000000000",
    "/admin/programs",
    "/admin/approvals",
    "/points/leaderboard",
    "/api/statement",
    "/api/export/members",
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

test("the install manifest, app icon and service worker load without signing in", async ({
  request,
}) => {
  const manifest = await request.get("/manifest.webmanifest");
  expect(manifest.ok()).toBe(true);
  expect((await manifest.json()).short_name).toBe("PSSCHUTP");
  const icon = await request.get("/pwa-icon/192");
  expect(icon.headers()["content-type"]).toBe("image/png");
  const sw = await request.get("/sw.js");
  expect(sw.headers()["cache-control"]).toContain("no-store");
});

test("push dispatch refuses requests without the shared secret", async ({ request }) => {
  expect((await request.post("/api/push/dispatch")).status()).toBe(401);
  const wrong = await request.post("/api/push/dispatch", {
    headers: { Authorization: "Bearer wrong" },
  });
  expect(wrong.status()).toBe(401);
});

test("the statement verification page is public and rejects unknown codes", async ({ page }) => {
  await page.goto("/verify/00000000-0000-4000-8000-000000000000");
  await expect(page).toHaveURL(/\/verify\//);
  await expect(page.getByRole("heading", { name: "Penyata tidak dijumpai" })).toBeVisible();
  await page.goto("/verify/not-a-real-id");
  await expect(page.getByRole("heading", { name: "Penyata tidak dijumpai" })).toBeVisible();
});
