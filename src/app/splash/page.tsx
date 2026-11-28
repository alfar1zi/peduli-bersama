import { redirect } from "next/navigation";

// The entry point is "/", so this path exists only for old links.
export default function LegacySplashPage() {
  redirect("/");
}
