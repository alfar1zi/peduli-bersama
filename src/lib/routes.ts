/**
 * Route chrome rules.
 *
 * ON_RAMP_ROUTES own the whole viewport: no header row, no bottom tab bar, no
 * reserved tab-bar padding. They are all before a session exists.
 *
 * FULL_SCREEN_ROUTES are in-app tasks that ask for full attention, like the
 * request composer. The tab bar would compete with their own bottom action,
 * so it is hidden and the page keeps the only anchor at the bottom.
 *
 * HEADERLESS_ROUTES keep the bottom tab bar but render their own top area, so
 * the app header row would only duplicate what the page already says.
 *
 * Every display control reads these lists so they cannot drift apart.
 */
export const ON_RAMP_ROUTES = [
  "/",
  "/splash",
  "/masuk",
  "/masuk/verifikasi",
  "/menunggu-persetujuan",
  "/masuk/undangan",
] as const;

export const FULL_SCREEN_ROUTES = ["/butuh/baru"] as const;

export const HEADERLESS_ROUTES = ["/dashboard"] as const;

/** Authority console is an out-of-band tool, not part of the mobile app shell. */
export function isAdminRoute(pathname: string): boolean {
  return pathname === "/otoritas" || pathname.startsWith("/otoritas/");
}

export function isOnRampRoute(pathname: string): boolean {
  return ON_RAMP_ROUTES.some((route) => route === pathname);
}

export function isFullScreenRoute(pathname: string): boolean {
  return FULL_SCREEN_ROUTES.some((route) => route === pathname);
}

export function isHeaderlessRoute(pathname: string): boolean {
  return HEADERLESS_ROUTES.some((route) => route === pathname);
}
