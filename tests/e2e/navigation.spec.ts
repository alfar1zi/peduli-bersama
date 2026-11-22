import { expect, test } from "@playwright/test";

test("landing page exposes navigation and a login entry", async ({ page }) => {
  await page.goto("/");

  const nav = page.getByRole("navigation", { name: "Navigasi utama" });
  await expect(nav).toBeVisible();
  await expect(nav.getByRole("link", { name: "Masuk" })).toHaveAttribute("href", "/masuk");
  await expect(page.getByRole("link", { name: "Lewati navigasi" })).toBeAttached();
});
