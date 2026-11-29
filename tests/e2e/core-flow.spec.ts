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

async function login(page: Page, phone: string) {
  await page.goto("/masuk");
  await chooseWarga(page);
  await page.getByLabel("Nomor WhatsApp").fill(phone);
  await page.getByRole("button", { name: "Kirim kode OTP" }).click();
  await expect(page).toHaveURL(/\/masuk\/verifikasi/);
  // Demo builds sign in with the fixed quick-login code; OTP delivery is a
  // future feature, so the verification screen no longer prints a random code.
  await page.getByLabel("Kode akses").fill("000000");
  await page.getByRole("button", { name: "Verifikasi" }).click();
  // The credential exchange plus the session cookie round trip is slower than a
  // page navigation, and the dev server is compiling under a full suite run.
  // An accepted member lands on the dashboard; only a number with no accepted
  // membership still sees the pending screen.
  await expect(page).toHaveURL(/\/(dashboard|menunggu-persetujuan)/, { timeout: 20_000 });
}

/**
 * A submit that fires a request can be swallowed if the click lands before the
 * client bundle hydrates: the markup is there, the handler is not. In dev that
 * window is real. Filling works either way, so this presses until the request
 * actually leaves, which is what a person would do.
 */
async function submitAndAwait(page: Page, action: () => Promise<void>, waitFor: () => Promise<unknown>) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const pending = waitFor();
    await action();
    const result = await Promise.race([
      pending.then(() => "sent" as const),
      page.waitForTimeout(16000).then(() => "missed" as const),
    ]);
    if (result === "sent") return;
  }
  throw new Error("the submit never reached the server: the page is probably not hydrated");
}

async function logout(page: Page) {
  // Sign out lives on the account screen behind an in-app confirmation.
  await page.goto("/akun", { waitUntil: "domcontentloaded" });
  const keluar = page.getByRole("button", { name: "Keluar" });
  // After a decision the shared SWR cache can still be settling; a reload
  // gives the account screen a fresh /api/me read.
  if ((await keluar.count()) === 0) await page.reload({ waitUntil: "domcontentloaded" });
  await keluar.click();
  await page.getByRole("button", { name: "Ya, keluar" }).click();
  await expect(page).toHaveURL(/\/masuk$/, { timeout: 10000 });
}

// Four sign-ins and the full request lifecycle: give the spec the time the work
// actually takes instead of trimming the assertions.
test.setTimeout(180_000);

// Runs alone: the demo accounts are fixed phone numbers, and a second copy
// signing in as the same number supersedes the first copy's one-time code.
test.describe.configure({ mode: "serial" });

test("requester, coordinator, and helper complete a request", async ({ page }) => {
  test.skip(!process.env.DATABASE_URL, "requires a seeded database");

  // Only values the new select offers, so the test never stalls on an option.
  const peopleOptions = [2, 3, 4, 5, 6, 8, 10, 12, 15];
  const dayOptions = [2, 3, 5, 7, 10, 14, 21];
  const people = peopleOptions[Math.floor(Math.random() * peopleOptions.length)];
  const days = dayOptions[Math.floor(Math.random() * dayOptions.length)];

  await login(page, "081234567890");
  await page.goto("/butuh/baru");
  // Category is a visual card now, not a select.
  await page.getByRole("button", { name: "Makanan siap saji" }).click();
  await page.locator("#householdSize").selectOption(String(people));
  await page.locator("#days").selectOption(String(days));
  await page.locator("#privateNote").fill("Permintaan simulasi untuk uji alur.");
  let created: { id?: string } = {};
  await submitAndAwait(
    page,
    () => page.getByRole("button", { name: "Ajukan Permintaan" }).click(),
    async () => {
      const response = await page.waitForResponse(
        (r) => r.request().method() === "POST" && /\/api\/needs$/.test(new URL(r.url()).pathname),
        { timeout: 30000 },
      );
      created = (await response.json()) as { id?: string };
    },
  );
  // A submitted request lands on the owner's pending list with an explicit
  // status banner; the public feed only shows verified requests.
  await expect(page).toHaveURL(/\/permintaan-saya\?tab=aktif&submitted=1$/);
  await expect(page.getByRole("status").first()).toContainText("Menunggu Verifikasi");
  await expect(page.getByRole("status").first()).toContainText("Pengajuan Anda sedang ditinjau oleh Coordinator.");
  // A fresh login supersedes the previous session; no sign-out needed here.
  await login(page, "081111111111");
  await page.goto("/koordinator/antrian");
  // Target the record this run created. A rerun leaves older rows behind, and a
  // random size can match one of them.
  const submitted = page
    .getByRole("listitem")
    .filter({ has: page.locator(`a[href="/permintaan/${created.id}"]`) });
  await expect(submitted).toBeVisible();
  await submitted.getByRole("link").click();
  await page.waitForURL(/\/permintaan\//, { timeout: 15000 });
  await page.getByRole("button", { name: "Setujui" }).click();
  // The detail page names a verified request "Terverifikasi" in its hero badge.
  await expect(page.locator(".verified-badge")).toHaveText("Terverifikasi");
  await login(page, "081234567891");
  await page.goto("/butuh");
  const need = page
    .getByRole("listitem")
    .filter({ has: page.locator(`a[href="/permintaan/${created.id}"]`) });
  await expect(need).toBeVisible();
  // Claiming now happens from the detail decision screen, not the feed.
  await need.getByRole("link", { name: /Lihat detail/i }).click();
  await expect(page).toHaveURL(new RegExp(`/permintaan/${created.id}`));
  const claimed2 = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().endsWith("/claim") &&
      response.ok(),
  );
  await page.getByRole("button", { name: /Saya bisa bantu/i }).click();
  await claimed2;
  await page.goto("/bantuan-saya");
  // The list is newest first and a re-run of this spec leaves earlier claims
  // behind, so the claim just made is the first matching row.
  const claim = page
    .getByRole("listitem")
    .filter({ hasText: "Makanan siap saji" })
    .filter({ hasText: "Sedang dibantu" })
    .first();
  await expect(claim).toBeVisible();
  await claim.getByRole("button", { name: "Sudah dititipkan" }).click();
  await expect(
    page
      .getByRole("listitem")
      .filter({ hasText: "Makanan siap saji" })
      .filter({ hasText: "Sudah dititipkan" })
      .first(),
  ).toBeVisible();
  await logout(page);

  await login(page, "081234567890");
  await page.goto("/permintaan-saya");
  const own = page.getByRole("listitem").filter({ hasText: "Sudah dititipkan" }).first();
  await expect(own).toBeVisible();
  await own.getByRole("link").click();
  // The detail view fetches its own payload, and in dev the API route compiles
  // on first hit, which can take longer than the default assertion timeout.
  await expect(page.getByRole("heading", { level: 1, name: "Detail permintaan" })).toBeVisible();
  await expect(page.getByText("Sudah dititipkan")).toBeVisible();
  await page.getByRole("button", { name: "Sudah diterima" }).click();
  await expect(page.getByText("Selesai")).toBeVisible();
});
