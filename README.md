# Telisik

Telisik adalah Test Case Management System (TCMS) self-hosted untuk mengelola test case, test run,
bug, dan sesi exploratory testing, dengan integrasi Jira Cloud.

> **Status:** M10 selesai (auth, project & anggota, folder, test case, template/custom field,
> lampiran, komentar, import/export CSV, test run & eksekusi, dashboard project, manajemen bug,
> integrasi Jira Cloud, halaman bug publik, tampilan responsif, data demo, test E2E, sesi
> exploratory testing, laporan & analitik). Lihat
> [docs/ANALISIS.md](docs/ANALISIS.md) untuk rancangan lengkap dan daftar milestone.

## Struktur repository

```
telisik/
├── backend/      Laravel 13 (API-only, PostgreSQL) — REST API /api/v1
├── frontend/     Next.js 14 + HeroUI — dimodifikasi dari frontend UnitTCMS
├── docs/         Dokumen rancangan Telisik (analisis, ERD, daftar endpoint)
├── e2e/          Test end-to-end Playwright
├── Makefile                perintah pengembangan (make help)
├── playwright.config.ts    konfigurasi E2E (menjalankan API & frontend sendiri)
├── TELISIK-SPEC.md         spesifikasi proyek
└── LICENSE                 GNU GPL v3
```

## Kebutuhan

Pengembangan lokal berjalan langsung di host, tanpa Docker (Docker menyusul di milestone terpisah).

- Ubuntu 24.04 / Pop!_OS
- PHP 8.3+ dengan ekstensi `pdo_pgsql`, `mbstring`, `xml`, `curl`, `zip`, `bcmath`, `intl`, `gd`
- Composer 2
- Node.js 24+ (lihat `.nvmrc`)
- PostgreSQL 16+

Install di Ubuntu 24.04 / Pop!_OS 24.04 (paket bawaan memberi PHP 8.3 dan PostgreSQL 16):

```bash
sudo apt update
sudo apt install -y git unzip curl postgresql \
  php-cli php-pgsql php-mbstring php-xml php-curl php-zip php-bcmath php-intl php-gd

# Composer 2 (installer resmi: https://getcomposer.org/download/)
php -r "copy('https://getcomposer.org/installer', 'composer-setup.php');"
php composer-setup.php && sudo mv composer.phar /usr/local/bin/composer && rm composer-setup.php

# Node.js 24 lewat nvm (https://github.com/nvm-sh/nvm), dari root repository:
nvm install && nvm use
```

Cek cepat:

```bash
php -v && composer -V && node -v && psql --version
php -m | grep -E 'pdo_pgsql|intl|zip|bcmath'
```

## Setup lokal (langkah demi langkah)

### 1. Database PostgreSQL

Buat user `telisik` serta database `telisik` (aplikasi) dan `telisik_test` (test):

```bash
make db
# atau: sudo -u postgres psql < backend/database/sql/create-local-db.sql
```

Isi skrip:

```sql
CREATE USER telisik WITH PASSWORD 'telisik';
CREATE DATABASE telisik OWNER telisik ENCODING 'UTF8';
CREATE DATABASE telisik_test OWNER telisik ENCODING 'UTF8';
```

Ganti password `telisik` untuk lingkungan selain lokal (dan sesuaikan `DB_PASSWORD` di `backend/.env`).

> Bila PostgreSQL hanya mendengarkan di IPv6 (`::1`), pakai `DB_HOST=localhost` (default di
> `.env.example`), bukan `127.0.0.1`.

### 2. Install & konfigurasi

```bash
make setup
```

Perintah ini menjalankan:

- `backend`: `composer install`, salin `.env.example` → `.env`, `php artisan key:generate`,
  `php artisan storage:link`, `php artisan migrate`
- root: `npm install` (tooling lint/test)
- `frontend`: `npm install`, salin `.env.example` → `.env.local`

### 3. Jalankan semuanya

```bash
make dev        # atau: cd backend && composer run dev
```

`composer run dev` (Laravel `php artisan dev`) menjalankan sekaligus:

| Proses | Perintah | Alamat |
|--------|----------|--------|
| API | `php artisan serve --no-reload` (4 worker, `PHP_CLI_SERVER_WORKERS`) | http://localhost:8000 |
| Queue | `php artisan queue:listen` (driver database) | – |
| Scheduler | `php artisan schedule:work` | – |
| Frontend | `npm --prefix ../frontend run dev` | http://localhost:3000 |

Bisa juga dijalankan terpisah: `make backend`, `make frontend`, `make queue`, `make scheduler`.
Untuk server non-dev pakai `php artisan queue:work` (bukan `queue:listen`).

Mode dev Next.js mengompilasi setiap halaman saat pertama dibuka (beberapa detik). Untuk mencoba UI
dengan kecepatan sebenarnya, hentikan frontend dev lalu jalankan `make backend` (dan `make queue`)
di terminal lain serta `make preview` (build produksi + `next start` di port 3000).

User **pertama** yang mendaftar di http://localhost:3000/id/account/signup otomatis menjadi Admin.
Registrasi mandiri bisa dimatikan dengan `TELISIK_ALLOW_REGISTRATION=false`.

### 4. Data demo (opsional)

```bash
make seed       # tambah data demo ke database yang sudah dimigrasi
make fresh      # atau: kosongkan database lalu isi data demo (semua data lama HILANG)
```

Seeder membuat project **Toko Daring** (slug `toko-daring`) berisi 5 folder, 21 test case (2 di
antaranya berparameter), 2 test run dengan hasil eksekusi, 11 bug (5 tampil di halaman bug
publik http://localhost:3000/id/public/toko-daring/bugs), 3 sesi exploratory (selesai, dijeda,
direncanakan), dan 1 laporan tersimpan ("Tren eksekusi 30 hari", dibagikan ke anggota project).
Eksekusi dan bug demo disebar ke beberapa minggu terakhir agar grafik tren dan waktu penyelesaian
bug di menu Laporan berisi data. Akun demo, semuanya ber-password `password`:

| Email | Peran |
|-------|-------|
| `admin@telisik.test` | Admin aplikasi, Manager project |
| `developer@telisik.test` | Developer |
| `reporter@telisik.test` | Reporter |

Seeder tidak berjalan bila `APP_ENV=production`. Jangan pakai akun demo di server yang bisa diakses
orang lain.

### 5. Test & lint

```bash
make test       # Pest (backend, database telisik_test) + Vitest + typecheck (frontend)
make lint       # Pint + ESLint + Prettier
```

### 6. Test end-to-end (Playwright)

```bash
npx playwright install --with-deps chromium   # sekali saja
make e2e                                       # atau: npm run e2e
```

Playwright menjalankan sendiri API Laravel di port 8100 (setelah `migrate:fresh --seed` pada
database **`telisik_test`**, yang isinya dihapus) dan build produksi frontend di port 3100 (folder
`frontend/.next-e2e`, tidak mengganggu `.next` milik `make dev`). Database dan port dev
(8000/3000) tidak tersentuh. Skenario di `e2e/`:

- daftar akun baru dan membuat project; login akun demo; password salah ditolak
- alur QA: project → folder → test case → test run → hasil Failed → bug dari kegagalan
- halaman bug publik tanpa login (bug internal tidak tampil, slug tidak dikenal → halaman 404)
- layar 360px: menu project lewat drawer, daftar berupa kartu, tanpa scroll horizontal
- editor test case: penanda "belum disimpan" hanya muncul setelah ada perubahan
- editor run: test case yang sudah dihapus tampil terpisah dan bisa dikeluarkan dari run
- laporan bug: beberapa bug sekaligus dari satu run case, dengan screenshot, tempelan Ctrl+V, dan video

Admin demo login sekali (`e2e/auth.setup.ts`) dan sesinya dipakai ulang oleh skenario lain, karena
endpoint login dibatasi 5 percobaan per menit per email. Laporan HTML: `npm run e2e:report`. Variabel opsional: `E2E_DB_DATABASE`, `E2E_API_PORT`,
`E2E_WEB_PORT`, dan `E2E_CHROMIUM` (path Chromium lain). Workflow GitHub Actions
`.github/workflows/e2e.yml` menjalankan skenario yang sama dengan service PostgreSQL.

### 7. Dokumentasi API

```bash
make docs       # php artisan scribe:generate
```

Buka http://localhost:8000/docs (OpenAPI: http://localhost:8000/docs.openapi).

## Konfigurasi

### Backend (`backend/.env`)

Salin dari `backend/.env.example` (`make setup` melakukannya otomatis).

| Variabel | Default | Keterangan |
|----------|---------|------------|
| `APP_URL` | `http://localhost:8000` | URL API |
| `FRONTEND_URL` | `http://localhost:3000` | Origin CORS & link balik |
| `DB_*` | `pgsql` / `localhost` / `telisik` | PostgreSQL |
| `QUEUE_CONNECTION`, `CACHE_STORE`, `SESSION_DRIVER` | `database` | Ganti ke `redis` nanti tanpa ubah kode |
| `FILESYSTEM_DISK`, `ATTACHMENTS_DISK` | `local` | `s3` untuk storage S3-compatible (`AWS_*`, `AWS_ENDPOINT`) |
| `ATTACHMENTS_MAX_KB` | `51200` | Ukuran maksimum satu lampiran (KB); gambar, video `mp4`/`webm`/`mov`, PDF, log, arsip, dll. |
| `SANCTUM_TOKEN_EXPIRATION` | `10080` | Masa berlaku token login (menit) |
| `TELISIK_ALLOW_REGISTRATION` | `true` | Registrasi mandiri |
| `TELISIK_API_RATE_LIMIT` | `120` | Batas request API per menit per user (per IP bila belum login) |
| `TELISIK_JIRA_ALLOWED_HOSTS` | `*.atlassian.net,*.jira.com` | Host base URL Jira yang diizinkan (`*` = semua host https) |
| `TELISIK_TRACKER_TIMEOUT` | `20` | Timeout request ke Jira (detik) |
| `TELISIK_TRACKER_POLL_MINUTES` | `10` | Interval polling status issue Jira (menit) |

### Batas unggah lampiran

`php.ini` CLI bawaan Ubuntu hanya mengizinkan unggahan 2 MB per file (8 MB per request), sehingga
lampiran video gagal. Saat `make dev` / `php artisan serve`, backend otomatis menambahkan
`backend/php/uploads.ini` (64 MB per file, 520 MB per request) lewat `PHP_INI_SCAN_DIR`. Restart
`make dev` setelah memperbarui kode agar batas ini berlaku. Di server produksi atur nilai yang sama di
`php.ini` PHP-FPM, serta `client_max_body_size` bila memakai nginx.

### Integrasi Jira Cloud

Diatur per project oleh Manager di **Pengaturan project → Integrasi Jira Cloud**:

1. Buat API token di https://id.atlassian.com/manage-profile/security/api-tokens.
2. Isi URL situs (`https://perusahaan.atlassian.net`), email akun, API token, project key, dan issue type,
   lalu klik **Test koneksi**. Hasil test menampilkan issue type, status, dan prioritas yang tersedia.
3. Atur mapping severity → prioritas Jira dan status Jira → status bug, aktifkan, lalu simpan.
4. (Opsional) Buat webhook di Jira (Settings → System → WebHooks) dengan URL dan secret dari halaman
   pengaturan, event *Issue updated*, JQL `project = KEY`. URL API harus bisa diakses dari internet.
   Tanpa webhook, status tetap diperbarui oleh polling terjadwal.

Pengiriman bug ke Jira diproses oleh **queue worker** dan polling oleh **scheduler**, jadi keduanya harus
berjalan (`make dev` sudah menjalankannya; di server: `php artisan queue:work` dan cron
`* * * * * php artisan schedule:run`). Polling manual: `php artisan telisik:trackers-poll`.

### Halaman bug publik

Manager dapat mengaktifkan **Pengaturan project → Halaman bug publik**. Bug yang ditandai "tampilkan di
halaman bug publik" lalu terlihat tanpa login di `http://localhost:3000/id/public/<slug-project>/bugs`.
Yang ditampilkan hanya nomor, judul, ringkasan publik, severity, status, environment, dan tanggal.
Halaman ini tidak diindeks mesin pencari kecuali opsi noindex dimatikan.

### Sesi exploratory testing

Menu **Sesi Eksplorasi** di setiap project dipakai untuk pengujian tanpa skenario baku:

- Sesi berisi judul, charter (misi), area yang diuji, timebox, tester, dan tag; statusnya
  Direncanakan → Berlangsung → Selesai. Pembuat sesi otomatis menjadi tester.
- Timer bisa dimulai, dijeda, dilanjutkan, dan diselesaikan. Waktu jeda tidak dihitung, dan sesi
  yang sudah selesai bisa dibuka kembali.
- Catatan (note, observasi, pertanyaan, bug) otomatis diberi posisi timer (mis. `12:05`) dan bisa
  diberi screenshot, rekaman layar, atau log. Screenshot juga bisa ditempel dengan Ctrl+V.
- **Jadikan bug** membuka form bug yang sudah terisi dari catatan, termasuk lampirannya. Satu catatan
  boleh menghasilkan beberapa bug. **Jadikan test case** (Developer+) membuat test case di folder yang
  dipilih.
- Panel ringkasan menampilkan jumlah catatan per jenis, bug dan test case yang dibuat, serta jumlah
  catatan per tester.
- Beberapa tester bisa bekerja di sesi yang sama. Catatan tester lain muncul otomatis lewat polling
  setiap 5 detik (tanpa WebSocket).

### Laporan

Menu **Laporan** di setiap project berisi tiga tab dan daftar laporan tersimpan:

- **Eksekusi**: jumlah eksekusi, pass rate, tren harian/mingguan, distribusi status, dan progres
  per test run. Satu eksekusi adalah satu hasil yang dicatat, jadi eksekusi ulang ikut dihitung.
  Pass rate = lulus ÷ dieksekusi.
- **Tester**: jumlah eksekusi dan rata-rata durasi per tester.
- **Bug**: bug per severity, status, dan folder/modul, tren bug dibuat vs selesai, serta rata-rata
  waktu sampai bug diselesaikan. Yang dihitung adalah bug yang dibuat dalam periode, dengan status
  terkininya.
- Filter: periode (7/30/90/365 hari, semua, atau rentang sendiri maks. 3 tahun), interval
  (otomatis: harian sampai 45 hari, lalu mingguan), test run, dan tag test case. Tanggal dikelompokkan
  menurut zona waktu browser.
- **Laporan tersimpan**: pilih metrik, filter, dan jenis grafik (batang, batang horizontal, garis,
  area, tabel), lalu simpan. Laporan pribadi hanya terlihat oleh pembuatnya; laporan yang dibagikan
  terlihat oleh semua anggota project dan hanya bisa diubah pembuatnya atau Manager. Periode relatif
  (mis. 30 hari) dihitung ulang setiap kali laporan dibuka.
- Export **CSV** (UTF-8, angka mentah) dan **PDF** (tabel dan grafik batang sederhana) dari halaman
  laporan tersimpan, dalam bahasa UI yang sedang dipakai.
- **Perkiraan selesai** di editor test run: kecepatan eksekusi rata-rata sejak eksekusi pertama
  dipakai untuk memperkirakan tanggal selesai, lalu dibandingkan dengan due date run (sesuai jadwal,
  berisiko, atau lewat jatuh tempo).

### Frontend (`frontend/.env.local`)

Salin dari `frontend/.env.example` (`make setup` melakukannya otomatis).

| Variabel | Default | Keterangan |
|----------|---------|------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | Base URL API (dibaca saat build: build ulang bila diubah) |

### Tampilan responsif

UI diuji di lebar 360, 768, dan 1280 px. Di bawah 768 px sidebar project menjadi drawer (tombol
**Menu project**), tabel menjadi daftar kartu, dan panel dua kolom (folder/test case, run/detail case)
ditampilkan bergantian dengan tombol kembali.

## Lisensi

Telisik dirilis di bawah **GNU General Public License v3.0**. Lihat [LICENSE](./LICENSE).

### Frontend dimodifikasi dari UnitTCMS (GPLv3)

Frontend Telisik merupakan turunan dari frontend [UnitTCMS](https://github.com/kimatata/unittcms)
(Copyright © 2024-present UnitTCMS, kimatata dan kontributor), yang dirilis di bawah GNU GPL v3.
File LICENSE asli dan copyright notice UnitTCMS dipertahankan.

Catatan modifikasi:

| Tanggal    | Perubahan |
|------------|-----------|
| 2026-12-04 | Fork dari UnitTCMS commit `85513a2`. Backend Node.js lama, Dockerfile/docker-compose, dan situs docs dipindah ke `reference/` (folder ini dihapus pada 2026-12-07). Backend baru Laravel dibuat di `backend/`. |
| 2026-12-04 | Lapisan API frontend diganti API client terpusat (`frontend/lib/api`) untuk backend Laravel + Sanctum. Bahasa dikurangi menjadi Indonesia (default) dan Inggris. Branding menjadi Telisik, SSO OIDC dan mode demo dihapus, port dev frontend menjadi 3000. |
| 2026-12-04 | Halaman project, anggota, dan tag memakai API baru (peran manager/developer/reporter). |
| 2026-12-04 | Folder & test case memakai API baru: enum string, editor rich text (Tiptap), langkah dapat diurutkan, template & custom field, lampiran via signed URL, komentar pada test case, import/export CSV (template XLSX lama dihapus). |
| 2026-12-04 | Test run memakai API baru: status run/case berbasis string (tambah `blocked`), pilih case per folder lalu simpan sekali, catat hasil langsung (status, durasi, catatan) termasuk bulk, assignee, lampiran bukti, riwayat hasil lintas run, export CSV/JSON/JUnit. Dashboard project memakai endpoint agregat baru. |
| 2026-12-05 | Halaman Bug baru (daftar dengan filter/urutan, form buat/ubah, lampiran, komentar), tombol "Buat bug" dari hasil run case yang gagal dengan isian otomatis, menu Bug di sidebar project, ringkasan bug aktif di dashboard. |
| 2026-12-05 | Pengaturan integrasi Jira Cloud di halaman Pengaturan project (test koneksi, mapping prioritas & status, webhook), panel Jira di detail bug (buat issue / tambah komentar dengan autocomplete issue, status sinkron, coba ulang, lepas tautan). |
| 2026-12-07 | Halaman bug publik tanpa login (`/[locale]/public/[slug]/bugs`, daftar dengan cari/filter/urutan/pagination dan detail) dengan layout publik terpisah; halaman aplikasi dipindah ke route group `(app)` (URL tetap); `DropdownLanguage` dipindah ke `components/`; kartu pengaturan halaman bug publik. |
| 2026-12-07 | Indikator loading: progress bar navigasi, `loading.tsx` per segmen, spinner di tabel/dashboard/pohon folder, dan `AsyncButton` (tombol otomatis loading & non-aktif selama aksi berjalan). Performa: context token dimemo dan efek halaman hanya bergantung pada status login (data tidak dimuat ulang 4–6×), GET identik yang sedang berjalan dibagi satu request, pohon folder tidak dimuat ulang saat berpindah folder, `optimizePackageImports` untuk HeroUI & lucide-react. |
| 2026-12-07 | Relasi bug ↔ test case/run case diperluas: tab Bug di run case bisa menautkan bug yang sudah ada dan melepas tautan, tawaran "Buat bug / Tautkan bug" setelah case ditandai Failed, buat bug massal untuk case gagal tanpa bug di editor run, bagian "Bug terkait" di halaman test case, pilihan test case dan daftar "Gagal di run" di form bug, serta kartu pengaturan "Bug otomatis" (default mati). |
| 2026-12-07 | Tampilan responsif: sidebar project menjadi drawer di layar kecil (komponen `projectNav`), tabel project/bug/run/anggota/pengguna/test case menjadi daftar kartu (`MobileCardList`), `ResizablePane` menumpuk panel dengan tombol kembali di mobile, toolbar dan header akun bisa membungkus. Test E2E lama UnitTCMS (`e2e/*.spec.ts`, `playwright.dev.config.ts`, workflow berbasis Docker) diganti skenario Playwright baru tanpa Docker; folder `reference/` dihapus. |
| 2026-12-07 | `RichTextEditor` tidak lagi memancarkan perubahan saat editor dibuat (`setEditable(..., false)` dan hanya transaksi yang mengubah dokumen yang dilaporkan), sehingga tombol Perbarui di editor test case/run tidak bertanda "belum disimpan" setelah dimuat atau disimpan. |
| 2026-12-07 | Editor run menampilkan panel "Test case terhapus di run ini" (`DeletedRunCases`) untuk run case yang test case-nya sudah dihapus: status terakhir, tautan ke detail/riwayat, serta tombol keluarkan/masukkan lagi yang disimpan lewat Perbarui. |
| 2026-12-07 | Form Bug baru: lampiran (screenshot, rekaman layar, log) bisa dipilih, diseret, atau ditempel (Ctrl+V) sebelum bug dibuat, dengan pratinjau gambar/video (`PendingAttachments`); satu laporan bisa berisi beberapa bug (tab Bug 1, Bug 2, …, konteks test case/modul/environment disalin dari bug pertama) yang dibuat sekaligus. |
| 2026-12-08 | Pemulihan `ChunkLoadError` (`ChunkErrorRecovery`, `utils/chunkReload.ts`, `error.tsx`): bila tab lama meminta chunk yang sudah tidak ada (mis. `next dev` di-restart lalu animasi HeroUI dimuat lazy), halaman dimuat ulang sekali secara otomatis (maks. sekali per 30 detik). |
| 2026-12-08 | Menu **Sesi Eksplorasi** (M9): daftar sesi (tabel/kartu), ruang kerja sesi dengan timer, catatan bertimestamp beserta lampiran, filter jenis catatan, ringkasan, dan konversi catatan menjadi bug (`/bugs/new?sessionEntryId=`) atau test case. Form bug menampilkan sesi asal temuan. `flattenFolders` dipindah ke `utils/folderOptions.ts`. |
| 2026-12-09 | Menu **Laporan** (M10): tab Eksekusi/Tester/Bug dengan kartu KPI, grafik ApexCharts (palet status/severity yang lolos uji buta warna, mode gelap, tampilan tabel), filter periode/interval/run/tag, pembuat laporan dengan pratinjau langsung, halaman laporan tersimpan dengan export CSV/PDF, serta panel perkiraan selesai (`RunForecast`) di editor test run. `pickRecord` ditambahkan di `utils/messages.ts`. |

### Referensi fitur

Beberapa fitur Fase 2 (exploratory session, script export, reports, dll.) terinspirasi secara konsep
dari [TestPlanIt](https://github.com/testplanit/testplanit) (AGPL-3.0). Tidak ada kode, skema
database, komponen, teks UI, maupun aset dari TestPlanIt yang disalin atau di-port. Semua
implementasi ditulis dari nol.
