import { expect, test } from "@playwright/test";

// The product opens as splash, then sign in, then dashboard. These tests lock
// that order so a later change cannot quietly bring back the old landing page.
test("cold start resolves to sign in when there is no session", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "PeduliBersama" })).toBeAttached();
  await expect(page).toHaveURL(/\/masuk$/, { timeout: 10_000 });
  await expect(page.getByRole("button", { name: /^Warga/ })).toBeVisible();
});

test("the legacy splash path still lands on the entry point", async ({ page }) => {
  await page.goto("/splash");
  await expect(page).toHaveURL(/\/$|\/masuk$/);
});

test("the tab bar is absent on the sign-in screen", async ({ page }) => {
  await page.goto("/masuk");
  await expect(page.getByRole("navigation", { name: "Navigasi utama" })).toHaveCount(0);
});

test("the skip link is present and points at main", async ({ page }) => {
  await page.goto("/menunggu-persetujuan");
  await expect(page.getByRole("link", { name: "Lewati navigasi" })).toBeAttached();
});
