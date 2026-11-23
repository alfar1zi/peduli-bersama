import { expect, test } from "@playwright/test";

const phone = { width: 360, height: 640 };

test.describe("phone layout", () => {
  test.use({ viewport: phone, hasTouch: true });

  test("no route scrolls sideways and every target is at least 44px", async ({ page }) => {
    const routes = ["/", "/masuk", "/butuh", "/tips", "/koordinator/antrian", "/koordinator/undangan"];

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

  test("the collapsed display launcher never sits on a control", async ({ page }) => {
    // The open panel is a modal sheet with a backdrop, so it covers content on
    // purpose. What must never happen is the collapsed launcher sitting on top
    // of a control, which is what it did over the submit button and the tab bar.
    for (const route of ["/masuk", "/butuh", "/tips"]) {
      await page.goto(route);

      const hits = await page.evaluate(() => {
        const launcher = [...document.querySelectorAll("button")].find(
          (el) => el.textContent?.trim() === "Pengaturan tampilan",
        );
        if (!launcher) return ["launcher not found"];
        const launcherRect = launcher.getBoundingClientRect();
        const found: string[] = [];
        for (const el of document.querySelectorAll("a[href], button, input, select, textarea")) {
          if (launcher.contains(el) || el.contains(launcher)) continue;
          const rect = el.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) continue;
          const hitsLauncher =
            rect.right > launcherRect.left &&
            rect.left < launcherRect.right &&
            rect.bottom > launcherRect.top &&
            rect.top < launcherRect.bottom;
          if (hitsLauncher) {
            found.push(`${el.tagName.toLowerCase()} "${(el.textContent ?? "").trim().slice(0, 22)}"`);
          }
        }
        return found;
      });

      expect(hits, `${route}: the launcher covers a control`).toEqual([]);
    }
  });

  test("the open display sheet can be dismissed", async ({ page }) => {
    await page.goto("/masuk");
    await page.getByRole("button", { name: "Pengaturan tampilan" }).click();
    await expect(page.getByRole("button", { name: "Tutup" })).toBeVisible();
    await page.getByRole("button", { name: "Tutup" }).click();
    await expect(page.getByRole("button", { name: "Tutup" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pengaturan tampilan" })).toBeVisible();
  });

  test("the phone nav stays on one line and the menu opens", async ({ page }) => {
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
    const nav = page.getByRole("navigation", { name: "Navigasi utama" });
    await expect(nav).toBeVisible();

    const navHeight = await nav.evaluate((el) => Math.round(el.getBoundingClientRect().height));
    // Brand, three destinations and the menu button fit one 44px row plus padding.
    expect(navHeight).toBeLessThanOrEqual(64);

    const menuButton = page.getByRole("button", { name: "Menu" });
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
    await menuButton.click();
    await expect(menuButton).toHaveAttribute("aria-expanded", "true");
    await page.keyboard.press("Escape");
    await expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  test("the login form fits a short phone without clipping", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 480 });
    await page.goto("/masuk");
    const top = await page.getByRole("heading", { level: 1 }).evaluate((el) => el.getBoundingClientRect().top);
    expect(top).toBeGreaterThanOrEqual(0);
    await expect(page.getByRole("button", { name: "Kirim kode" })).toBeVisible();
  });
});
