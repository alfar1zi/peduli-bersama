import { expect, test } from "@playwright/test";

const phone = { width: 360, height: 640 };

test.describe("phone layout", () => {
  test.use({ viewport: phone, hasTouch: true });

  test("no route scrolls sideways and every target is at least 44px", async ({ page }) => {
    const routes = ["/masuk", "/dashboard", "/butuh", "/tips", "/koordinator/antrian", "/koordinator/undangan"];

    for (const route of routes) {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const result = await page.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const undersized: string[] = [];
        for (const el of document.querySelectorAll("a[href], button, input, select, summary")) {
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          // The skip link is 1px until focused; it is measured when focused.
          if (el.classList.contains("sr-only")) continue;
          if (rect.height < 44 || rect.width < 44) {
            undersized.push(
              `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") ?? el.textContent ?? "").trim().slice(0, 24)}" ${Math.round(rect.width)}x${Math.round(rect.height)}`,
            );
          }
        }
        return { overflow: document.documentElement.scrollWidth - vw, undersized };
      });

      expect(result.overflow, `${route} scrolls sideways`).toBeLessThanOrEqual(0);
      expect(result.undersized, `${route} has targets under 44px`).toEqual([]);
    }
  });



  test("the phone nav stays on one line and has no header row", async ({ page }) => {
    await page.route("**/api/me", (route) =>
      route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          user: { id: "u1", displayName: "Anggota", phone: "081200000000" },
          communities: [{ id: "c1", name: "RT08", status: "ACTIVE", role: "MEMBER" }],
        }),
      }),
    );
    await page.goto("/butuh");
    // No kaku top bar: these screens own their own title and have no rule under it.
    await expect(page.getByRole("banner")).toHaveCount(0);

    const navbar = page.getByRole("navigation", { name: "Navigasi utama bawah" });
    await expect(navbar).toBeVisible();
    const navbarHeight = await navbar.evaluate((el) => Math.round(el.getBoundingClientRect().height));
    expect(navbarHeight).toBeLessThanOrEqual(78);
    await expect(navbar.getByRole("link", { name: "Akun" })).toBeVisible();
  });

  test("the login form fits a short phone without clipping", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 480 });
    await page.goto("/masuk");
    const first = await page.getByRole("heading", { level: 1 }).evaluate((el) => el.getBoundingClientRect().top);
    expect(first).toBeGreaterThanOrEqual(0);

    // State 2: the phone field and its button must still fit.
    await page.getByRole("button", { name: /^Warga/ }).click();
    const heading = page.getByRole("heading", { level: 1 });
    await expect(heading).toBeVisible();
    const top = await heading.evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    await expect(page.getByRole("button", { name: "Kirim kode OTP" })).toBeVisible();
  });
});
