import { expect, type Page, test } from "@playwright/test";

/**
 * The sign-in screen starts on the role choice, so a test that wants the phone
 * field has to make the same choice a person makes.
 */
async function chooseWarga(page: Page) {
  const roleCard = page.getByRole("button", { name: /^Warga/ });
  if (await roleCard.isVisible().catch(() => false)) {
    await roleCard.click();
    await page.getByLabel("Nomor WhatsApp").waitFor({ state: "visible" });
  }
}

test("phone entry rejects an invalid number", async ({ page }) => {
  await page.goto("/masuk");
  await chooseWarga(page);
  await page.getByLabel("Nomor WhatsApp").fill("123");
  await page.getByRole("button", { name: "Kirim kode OTP" }).click();
  await expect(page.getByText("Nomor telepon terlalu pendek")).toBeVisible();
});
