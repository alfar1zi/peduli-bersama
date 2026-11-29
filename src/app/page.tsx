"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

/**
 * Splash. The first thing a cold start shows, and the only screen that is
 * purely the brand.
 *
 * White ground, two decorative green waves anchored to opposite corners, the
 * mark in the middle and nothing else. No tagline, no progress bar: the apps
 * that looked cheap in the reference study were the ones that added a slogan or
 * a spinner to a screen that is already telling you it is working.
 *
 * The screen is not a fixed timer. It leaves when the session answer is in hand
 * and the minimum display beat has passed, whichever is later, so it never
 * flashes off before the mark has been read and never sits longer than the
 * network needs.
 */
export default function EntryPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  const me = useSWR<MeResponse>("/api/me", fetcher, {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
  });

  useEffect(() => {
    const minimum = setTimeout(() => setReady(true), 900);
    return () => clearTimeout(minimum);
  }, []);

  useEffect(() => {
    if (!ready || me.isLoading) return;
    // The server owns the role. A session with an ACTIVE membership goes
    // straight into the app; /dashboard picks the resident or coordinator
    // surface from that same membership. A session still waiting for approval
    // lands on the pending screen, never on an empty dashboard.
    let destination = "/masuk";
    if (me.data?.user) {
      const active = me.data.communities.some((item) => item.status === "ACTIVE");
      destination = active ? "/dashboard" : "/menunggu-persetujuan";
    }
    const go = setTimeout(() => router.replace(destination), 120);
    return () => clearTimeout(go);
  }, [ready, me.isLoading, me.data, router]);

  return (
    <main className="splash-screen ramp">
      <h1 className="sr-only">PeduliBersama</h1>

      {/* Top-left: two soft lime bands, wider at the corner and thinning out. */}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 300 180"
        fill="none"
        className="splash-wave splash-wave-top"
      >
        <defs>
          <linearGradient id="splashTopBack" x1="0" y1="0" x2="250" y2="140" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#98D86E" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#E8F8DC" stopOpacity="0.05" />
          </linearGradient>
          <linearGradient id="splashTopFront" x1="0" y1="0" x2="200" y2="130" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#BCE89B" stopOpacity="0.62" />
            <stop offset="100%" stopColor="#F4FCEE" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M0 0H238C188 44 120 40 74 94C40 133 14 154 0 164V0Z" fill="url(#splashTopBack)" />
        <path d="M0 0H160C112 34 72 78 0 112V0Z" fill="url(#splashTopFront)" />
      </svg>

      <Image
        src="/brand/logo-embrace.png"
        alt=""
        width={440}
        height={327}
        priority
        sizes="(max-width: 400px) 58vw, 232px"
        className="splash-mark select-none"
      />

      {/* Bottom: three stacked bands, the darkest one last so the page ends on
          the brand colour instead of fading out. */}
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 400 130"
        preserveAspectRatio="none"
        className="splash-wave splash-wave-bottom"
      >
        <path d="M0 92C90 85 160 125 250 95C315 72 360 35 400 25V130H0Z" fill="#D8F3C5" />
        <path d="M0 112C110 125 200 115 280 82C335 60 375 58 400 62V130H0Z" fill="#7BC950" />
        <path d="M0 105C85 102 155 132 245 105C315 84 360 72 400 78V130H0Z" fill="#0D6E2E" />
      </svg>
    </main>
  );
}
