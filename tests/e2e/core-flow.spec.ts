import { expect, type Page, test } from "@playwright/test";

async function login(page: Page, phone: string) {
  await page.goto("/masuk");
  await page.getByLabel("Nomor telepon").fill(phone);
  await page.getByRole("button", { name: "Kirim kode" }).click();
  await expect(page).toHaveURL(/\/masuk\/verifikasi/);
  const demoLine = page.getByText(/Kode demo:/);
  await expect(demoLine).toBeVisible();
  const code = (await demoLine.locator("span").textContent())?.trim() ?? "";
  await page.getByLabel("Kode akses").fill(code);
  await page.getByRole("button", { name: "Verifikasi" }).click();
  await expect(page).toHaveURL(/\/menunggu-persetujuan/);
}

async function logout(page: Page) {
  await page.getByRole("button", { name: "Keluar" }).click();
  await expect(page).toHaveURL(/\/$/);
}

test("requester, coordinator, and helper complete a request", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "requires a seeded database");

  const people = 2 + Math.floor(Math.random() * 18);
  const days = 2 + Math.floor(Math.random() * 28);
  const sizeText = `${people} orang, ${days} hari`;

  await login(page, "081234567890");
  await page.goto("/butuh/baru");
  await page.getByLabel("Jenis kebutuhan").selectOption("COOKED_MEAL");
  await page.getByLabel("Jumlah orang").fill(String(people));
  await page.getByLabel("Jumlah hari").fill(String(days));
  await page.getByRole("button", { name: "Kirim permintaan" }).click();
  await expect(page).toHaveURL(/\/butuh$/);
  await logout(page);

  await login(page, "081111111111");
  await page.goto("/koordinator/antrian");
  const submitted = page.getByRole("listitem").filter({ hasText: sizeText });
  await expect(submitted).toBeVisible();
  await submitted.getByRole("button", { name: "Verifikasi" }).click();
  await expect(submitted.getByText("VERIFIED")).toBeVisible();
  await logout(page);

  await login(page, "081234567891");
  await page.goto("/butuh");
  const need = page.getByRole("listitem").filter({ hasText: sizeText });
  await expect(need).toBeVisible();
  const claimed = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith("/claim") &&
      response.ok(),
  );
  await need.getByRole("button", { name: "Saya bisa bantu" }).click();
  await claimed;
  await page.goto("/bantuan-saya");
  const claim = page
    .getByRole("listitem")
    .filter({ hasText: "Makanan siap saji" })
    .filter({ hasText: "CLAIMED" });
  await expect(claim).toBeVisible();
  await claim.getByRole("button", { name: "Sudah dititipkan" }).click();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "Makanan siap saji" })
      .filter({ hasText: "HANDED_OVER" }),
  ).toBeVisible();
  await logout(page);

  await login(page, "081234567890");
  await page.goto("/permintaan-saya");
  const own = page.getByRole("listitem").filter({ hasText: "HANDED_OVER" });
  await expect(own).toBeVisible();
  await own.getByRole("link", { name: "Lihat detail" }).click();
  await expect(page.getByText("HANDED_OVER")).toBeVisible();
  await page.getByRole("button", { name: "Sudah diterima" }).click();
  await expect(page.getByText("CLOSED")).toBeVisible();
});
