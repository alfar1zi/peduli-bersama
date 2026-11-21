import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";

export default getRequestConfig(async () => {
  const stored = (await cookies()).get("NEXT_LOCALE")?.value;
  const locale = stored === "en" ? "en" : "id";
  return {
    locale,
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
