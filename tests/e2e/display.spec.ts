import { expect, test } from "@playwright/test";

test("display settings persist across a reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Pengaturan tampilan" }).click();
  await page.getByRole("button", { name: "Besar" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
  await page.getByRole("checkbox").check();
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-text-size", "large");
  await expect(page.locator("html")).toHaveAttribute("data-contrast", "high");
});

test("language toggle switches the tagline", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("Saling bantu, tanpa malu.")).toBeVisible();
  await page.getByRole("button", { name: "Pengaturan tampilan" }).click();
  await page.getByRole("button", { name: "Bahasa" }).click();
  await expect(page.getByText("Help each other, discreetly.")).toBeVisible();
});

test("phone entry rejects an invalid number", async ({ page }) => {
  await page.goto("/masuk");
  await page.getByLabel("Nomor telepon").fill("123");
  await page.getByRole("button", { name: "Kirim kode" }).click();
  await expect(page.getByText("Nomor telepon terlalu pendek")).toBeVisible();
});
