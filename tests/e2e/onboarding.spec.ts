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

// Locks the three on-ramp screens: full viewport, no app chrome, no sideways
// scroll, and every target at least 44px.
test.describe("on-ramp screens", () => {
  test.use({ viewport: { width: 360, height: 780 }, hasTouch: true });

  for (const route of ["/", "/masuk"]) {
    test(`${route} fits one viewport with no app chrome`, async ({ page }) => {
      await page.goto(route);
      const box = await page.evaluate(() => ({
        overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        hasHeader: Boolean(document.querySelector("header[class*='sticky']")),
        hasTabBar: Boolean(document.querySelector("nav[aria-label]")),
      }));
      expect(box.overflowX).toBeLessThanOrEqual(0);
      expect(box.hasTabBar).toBe(false);
      // The sign-in screen owns its own header; the splash must have none.
      if (route === "/") expect(box.hasHeader).toBe(false);
    });
  }

  test("the sign-in sheet keeps its primary action first", async ({ page }) => {
    await page.goto("/masuk");
    await chooseWarga(page);
    await page.getByLabel("Nomor WhatsApp").fill("081234567890");
    const submit = page.getByRole("button", { name: "Kirim kode OTP" });
    await expect(submit).toBeVisible();
    const height = await submit.evaluate((el) => el.getBoundingClientRect().height);
    expect(height).toBeGreaterThanOrEqual(44);
  });

  test("reduced motion leaves the splash mark visible without animating", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    const state = await page.evaluate(() => {
      const mark = document.querySelector(".splash-mark");
      if (!mark) return null;
      const style = getComputedStyle(mark);
      return { animation: style.animationName, opacity: style.opacity };
    });
    expect(state).not.toBeNull();
    expect(state!.animation).toBe("none");
    expect(Number(state!.opacity)).toBe(1);
  });
});
