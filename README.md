# PeduliBersama

Bantuan untuk tetangga yang butuh, tanpa bikin nama dan alamatnya jadi bahan obrolan.

Seorang warga bisa mengajukan kebutuhan makanan, atau melaporkan tetangga yang mungkin butuh bantuan. Koordinator memeriksa secara privat. Warga lain hanya melihat kartu kebutuhan yang samar: tidak ada nama, nomor telepon, nomor unit, atau catatan pribadi. Begitu kebutuhan disetujui, satu tetangga bisa mengambilnya. Barang diserahkan di titik netral, atau diantar ke pintu kalau pemohon tidak bisa keluar.

Tidak ada pembayaran. Tidak ada catatan utang. Tidak ada skor.

---

## Gambaran alur

```mermaid
flowchart LR
    A[Warga atau tetangga] -->|ajukan atau lapor| B[Koordinator]
    B -->|periksa privat| C{Setuju?}
    C -->|ya| D[Kartu kebutuhan<br/>tanpa identitas]
    C -->|tidak| E[Ditolak, tidak tayang]
    D --> F[Tetangga ambil]
    F --> G[Diserahkan]
    G --> H[Pemohon konfirmasi]
    H --> I[Selesai]
```

Kenapa alurnya begini: identitas pemohon hanya perlu diketahui koordinator. Tetangga yang membantu cukup tahu **apa** yang dibutuhkan dan **di mana** penyerahan, bukan siapa orangnya.

```mermaid
flowchart TB
    subgraph Privat, hanya koordinator
        N[Nama pemohon]
        P[Nomor telepon]
        U[Unit atau alamat]
        C[Catatan pribadi]
    end
    subgraph Tayang untuk warga
        K[Kategori kebutuhan]
        J[Jumlah orang dan hari]
        T[Titik serah]
        S[Status singkat]
    end
    N -.tidak pernah masuk.-> K
    P -.tidak pernah masuk.-> J
    U -.tidak pernah masuk.-> T
    C -.tidak pernah masuk.-> S
```

Diagram kedua itu bukan hiasan. Itu kontrak privasi yang diuji otomatis lewat tes kebocoran DTO. Kalau suatu hari ada field identitas lolos ke kartu warga, tesnya gagal.

---

## Yang sudah jalan

| Fitur | Singkatnya |
| --- | --- |
| Masuk dengan nomor | Nomor diubah jadi hash. Kode demo `000000`; pengiriman OTP asli masuk daftar pengembangan berikutnya. |
| Ajuan kebutuhan | Form dengan pilihan kategori, urgensi yang tenang, dan catatan untuk koordinator. |
| Antrean koordinator | Periksa, minta info, setujui, atau tolak. Identitas hanya ada di sini. |
| Kartu kebutuhan | Daftar berfilter dengan tombol "muat lebih banyak" dan kategori yang jelas. |
| Klaim oleh tetangga | Dari kartu, masuk ke detail dulu, baru memutuskan "Saya bisa bantu". Satu klaim aktif per kebutuhan. |
| Penyerahan dan penerimaan | Titik serah atau antar ke pintu, lalu pemohon mengonfirmasi. |
| Penawaran bantuan | Warga menawarkan barang; koordinator mencocokkan dengan kebutuhan yang paling relevan. |
| Notifikasi | Dikelompokkan per kebutuhan, dengan jumlah yang belum dibaca benar-benar dihitung dari seluruh data. |
| Metrik | Angka dihitung dari data nyata, tidak ada persentase rekaan. |
| Dua bahasa | Bahasa Indonesia dan English. |
| Aksesibilitas | Teks bisa diperbesar, kontras tinggi, gerakan bisa dimatikan, label dan fokus keyboard dirapiin. |
| Konsol otoritas | Di luar aplikasi seluler, di `/otoritas`, dengan akun tersendiri untuk memverifikasi koordinator. |

Yang masih direncanakan: pengiriman OTP sungguhan, PWA penuh, ekspor metrik, dan kategori bantuan di luar makanan.

---

## Siapa yang boleh melihat apa

Peran tidak ditebak dari tombol yang diklik di halaman masuk. Server yang memutuskan dari keanggotaan.

| Peran | Yang terlihat |
| --- | --- |
| Warga | Kartu kebutuhan tanpa identitas, pengajuannya sendiri, statusnya sendiri. |
| Koordinator | Identitas pemohon, catatan privat, antrean verifikasi, pencocokan, dan undangan. |
| Otoritas | Halaman `/otoritas` untuk memverifikasi pengajuan koordinator. Tidak ada di menu aplikasi seluler. |

Konsol otoritas sengaja berdiri sendiri: tidak ada bilah tab bawah, tidak ada tautan di menu akun, dan hanya bisa dimasuki lewat akun yang disiapkan di variabel lingkungan `ADMIN_EMAIL` dan `ADMIN_PASSWORD`. Kalau keduanya kosong, akses ditolak.

---

## Bukti dari lapangan

Lima percakapan singkat pada November 2026, dicatat sebagai parafrasa bukan kutipan per kata: Ketua RT, warga, keluarga yang merawat lansia, koordinator, dan tetangga yang melihat kebutuhan. Catatannya ada di `docs/validation/interview-notes-2026-11.md`.

Yang terdengar berulang:

- Orang baru sadar ada keluarga yang kesulitan saat ada yang pindah, bukan lewat formulir.
- Sebagian menolak bantuan karena malu atau takut dibicarakan.
- Keluarga adalah pertolongan pertama bagi lansia, tetapi tidak setiap lansia bisa memakai telepon sendiri.
- Koordinator khawatir bantuan dobel dan data bocor, terutama alamat, telepon, dan kondisi kesehatan.
- Tetangga yang melihat kebutuhan ragu melapor karena takut dianggap ikut campur; mereka mau lapor anonim dan diberi kabar bahwa kasusnya ditangani.

Ada batas jujur dalam sampel ini: satu orang yang diundang menolak tindak lanjut. Tidak ada klaim bahwa lima percakapan ini mewakili seluruh komunitas.

Angka BPS juga dipakai: pada Maret 2026, makanan menyusun 74,70% dari garis kemiskinan per orang per bulan (Rp499.886 dari Rp669.235). Itu angka resmi, bukan hasil hitungan tim.

---

## Data demo

Semua orang dan pengajuan di aplikasi adalah samaran: Bang Dimas, Kak Rina, Ibu Sari, RW 04 Mandiri, Keluarga Pak Tani. Tidak ada data pribadi asli. Label simulasi ditulis dengan bahasa yang tenang, "data contoh", bukan spanduk yang membuat seluruh layar terasa palsu.

Kode OTP tidak dikirim lewat SMS atau WhatsApp. Untuk demo, kode `000000` langsung masuk. Pengiriman kode asli adalah pekerjaan berikutnya.

---

## Menjalankan

```bash
pnpm install
cp .env.example .env.local
pnpm db:migrate
pnpm seed
pnpm dev
```

Buka `http://localhost:3000`. Untuk masuk: pilih Warga, isi nomor, lalu pakai kode `000000`.

Sebelum menjalankan pengujian apa pun, jalankan:

```bash
bash scripts/secret-scan.sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm e2e
```

Semua perintah itu dijalankan di mesin pengembang dan di CI setiap kali ada perubahan di `master`.

---

## Penyebaran

Aplikasi satu ini berisi tampilan sekaligus API. Vercel menjalankan aplikasi; Neon menyimpan database. Tidak ada backend terpisah.

- `DATABASE_URL` memakai connection string Neon.
- Postgres lokal juga jalan tanpa ubah kode, memakai driver node-postgres.
- `pnpm db:migrate` dijalankan sekali setiap ada perubahan skema.
- Penjadwalan harian memanggil `POST /api/jobs/tick` dengan `Authorization: Bearer $JOBS_SECRET`.
- `GET /api/health` dipakai untuk warm-up dan pemantauan.

Konsol otoritas ada di `/otoritas`, terpisah dari alur warga. Akunnya diatur lewat `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di lingkungan produksi.

---

## Tooling

Kode dan bagian dokumentasi disusun dengan bantuan agen coding atas arahan tim. Model yang dipakai: Claude Code dengan model DeepSeek V4.1 Flash. Perannya terbatas pada pekerjaan kode dan draf dokumen; keputusan desain, nada bahasa, dan hasil akhir tetap ditinjau tim.

---

## Singkatnya

Aplikasi ini tidak mencoba menggantikan kepercayaan yang sudah ada di komunitas. Ia hanya mencoba menjaga satu hal: orang yang membantu boleh tahu apa yang dibutuhkan, tanpa mengetahui siapa orangnya, kecuali koordinator yang memang dipercaya.
