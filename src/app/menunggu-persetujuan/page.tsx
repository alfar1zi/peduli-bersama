import Link from "next/link";

export default function PendingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-6 py-12">
      <h1 className="text-2xl font-semibold">Keanggotaan aktif</h1>
      <p className="text-sm text-neutral-600">
        Nomor anda sudah terverifikasi. Koordinator komunitas dapat melihat identitas anda.
        Warga lain hanya melihat pertanyaan dan penawaran bantuan.
      </p>
      <Link href="/" className="text-sm font-semibold text-teal-800 underline">
        Kembali ke beranda
      </Link>
    </main>
  );
}
