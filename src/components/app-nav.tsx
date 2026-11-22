"use client";

import { signOut } from "next-auth/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import useSWR from "swr";
import { fetcher, type MeResponse } from "@/lib/client/fetcher";

const memberLinks = [
  { href: "/butuh", label: "Kebutuhan" },
  { href: "/butuh/baru", label: "Ajukan bantuan" },
  { href: "/permintaan-saya", label: "Permintaan saya" },
  { href: "/bantuan-saya", label: "Bantuan saya" },
  { href: "/tips", label: "Tips" },
  { href: "/penawaran", label: "Penawaran" },
  { href: "/notifikasi", label: "Notifikasi" },
];

const coordinatorLinks = [
  { href: "/koordinator/antrian", label: "Antrean" },
  { href: "/koordinator/metrik", label: "Metrik" },
  { href: "/koordinator/tips", label: "Tips warga" },
  { href: "/koordinator/undangan", label: "Undangan" },
];

function linkClass(active: boolean): string {
  return active
    ? "font-semibold text-teal-900 underline underline-offset-4"
    : "text-neutral-700 hover:text-teal-800";
}

export function AppNav() {
  const pathname = usePathname();
  const me = useSWR<MeResponse>("/api/me", fetcher);
  const communities = me.data?.communities ?? [];
  const hasActiveMembership = communities.some((item) => item.status === "ACTIVE");
  const isCoordinator = communities.some(
    (item) => item.status === "ACTIVE" && item.role === "COORDINATOR",
  );
  const links = hasActiveMembership
    ? [...memberLinks, ...(isCoordinator ? coordinatorLinks : [])]
    : [];

  return (
    <header className="border-b border-neutral-200 bg-white">
      <nav
        aria-label="Navigasi utama"
        className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 text-sm"
      >
        <Link href="/" className={linkClass(pathname === "/")}>
          PeduliBersama
        </Link>
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={linkClass(pathname === link.href)}>
            {link.label}
          </Link>
        ))}
        {me.data ? (
          <div className="ml-auto flex items-center gap-3">
            <span className="text-neutral-600">{me.data.user.displayName}</span>
            <button
              type="button"
              onClick={() => void signOut({ callbackUrl: "/" })}
              className="rounded border border-neutral-300 px-3 py-1.5 font-medium hover:bg-neutral-50"
            >
              Keluar
            </button>
          </div>
        ) : (
          <Link href="/masuk" className={`ml-auto ${linkClass(pathname === "/masuk")}`}>
            Masuk
          </Link>
        )}
      </nav>
    </header>
  );
}
