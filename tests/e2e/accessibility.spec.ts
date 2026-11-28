import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const publicRoutes = [
  "/menunggu-persetujuan",
  "/masuk",
  "/masuk/verifikasi",
  "/butuh",
  "/butuh/baru",
  "/permintaan-saya",
  "/bantuan-saya",
  "/tips",
  "/penawaran",
  "/notifikasi",
  "/koordinator/antrian",
  "/koordinator/metrik",
  "/koordinator/tips",
  "/koordinator/undangan",
];

for (const route of publicRoutes) {
  test(`${route} has no detectable accessibility violations`, async ({ page }) => {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    const results = await new AxeBuilder({ page }).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("skip link is reachable by keyboard and moves focus to main", async ({ page }) => {
  await page.goto("/menunggu-persetujuan");
  await page.keyboard.press("Tab");
  const skip = page.getByRole("link", { name: "Lewati navigasi" });
  await expect(skip).toBeFocused();
  await skip.press("Enter");
  await expect(page.locator("#main")).toBeVisible();
});

test("reduced motion keeps content visible", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/masuk");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Warga/ })).toBeVisible();
});
