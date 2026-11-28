/**
 * Same-origin check for state-changing requests.
 *
 * A browser sends Origin on cross-site POSTs. When it is missing, the request
 * is treated as same-origin: native clients and same-origin navigations do not
 * send it, and the routes keep their JSON contract for server callers.
 */
export function assertSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("host");
  if (!host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}
