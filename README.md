# Telisik

Telisik adalah Test Case Management System (TCMS) self-hosted untuk mengelola test case, test run,
bug, dan sesi exploratory testing, dengan integrasi Jira Cloud.

> **Status:** M7 selesai (auth, project & anggota, folder, test case, template/custom field,
> lampiran, komentar, import/export CSV, test run & eksekusi, dashboard project, manajemen bug,
> integrasi Jira Cloud, halaman bug publik). Lihat
> [docs/ANALISIS.md](docs/ANALISIS.md) untuk rancangan lengkap dan daftar milestone.

## Struktur repository

```
telisik/
├── backend/      Laravel 13 (API-only, PostgreSQL) — REST API /api/v1
├── frontend/     Next.js 14 + HeroUI — dimodifikasi dari frontend UnitTCMS
├── docs/         Dokumen rancangan Telisik (analisis, ERD, daftar endpoint)
├── reference/    Kode lama UnitTCMS, HANYA referensi (dihapus di milestone M8)
│   ├── unittcms-backend/   backend Node.js/Express lama (jangan dijalankan/di-deploy)
│   ├── unittcms-docker/    Dockerfile, docker-compose, entrypoint lama (tidak dipakai)
│   └── unittcms-docs/      situs dokumentasi Docusaurus lama (tidak dipakai)
├── Makefile                perintah pengembangan (make help)
├── TELISIK-SPEC.md         spesifikasi proyek
└── LICENSE                 GNU GPL v3
```

## Kebutuhan

Pengembangan lokal berjalan langsung di host, tanpa Docker (Docker menyusul di milestone terpisah).

- Ubuntu 24.04 / Pop!_OS
- PHP 8.3+ dengan ekstensi `pdo_pgsql`, `mbstring`, `xml`, `curl`, `zip`, `bcmath`, `intl`, `gd`
- Composer 2
- Node.js 24+
- PostgreSQL 16+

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

### 4. Test & lint

```bash
make test       # Pest (backend, database telisik_test) + Vitest + typecheck (frontend)
make lint       # Pint + ESLint + Prettier
```

### 5. Dokumentasi API

```bash
make docs       # php artisan scribe:generate
```

Buka http://localhost:8000/docs (OpenAPI: http://localhost:8000/docs.openapi).

## Konfigurasi

### Backend (`backend/.env`)

| Variabel | Default | Keterangan |
|----------|---------|------------|
| `APP_URL` | `http://localhost:8000` | URL API |
| `FRONTEND_URL` | `http://localhost:3000` | Origin CORS & link balik |
| `DB_*` | `pgsql` / `localhost` / `telisik` | PostgreSQL |
| `QUEUE_CONNECTION`, `CACHE_STORE`, `SESSION_DRIVER` | `database` | Ganti ke `redis` nanti tanpa ubah kode |
| `FILESYSTEM_DISK`, `ATTACHMENTS_DISK` | `local` | `s3` untuk storage S3-compatible (`AWS_*`, `AWS_ENDPOINT`) |
| `SANCTUM_TOKEN_EXPIRATION` | `10080` | Masa berlaku token login (menit) |
| `TELISIK_ALLOW_REGISTRATION` | `true` | Registrasi mandiri |
| `TELISIK_JIRA_ALLOWED_HOSTS` | `*.atlassian.net,*.jira.com` | Host base URL Jira yang diizinkan (`*` = semua host https) |
| `TELISIK_TRACKER_TIMEOUT` | `20` | Timeout request ke Jira (detik) |
| `TELISIK_TRACKER_POLL_MINUTES` | `10` | Interval polling status issue Jira (menit) |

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

### Frontend (`frontend/.env.local`)

| Variabel | Default | Keterangan |
|----------|---------|------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000/api/v1` | Base URL API |

## Lisensi

Telisik dirilis di bawah **GNU General Public License v3.0**. Lihat [LICENSE](./LICENSE).

### Frontend dimodifikasi dari UnitTCMS (GPLv3)

Frontend Telisik merupakan turunan dari frontend [UnitTCMS](https://github.com/kimatata/unittcms)
(Copyright © 2024-present UnitTCMS, kimatata dan kontributor), yang dirilis di bawah GNU GPL v3.
File LICENSE asli dan copyright notice UnitTCMS dipertahankan.

Catatan modifikasi:

| Tanggal    | Perubahan |
|------------|-----------|
| 2026-12-04 | Fork dari UnitTCMS commit `85513a2`. Backend Node.js lama, Dockerfile/docker-compose, dan situs docs dipindah ke `reference/`. Backend baru Laravel dibuat di `backend/`. |
| 2026-12-04 | Lapisan API frontend diganti API client terpusat (`frontend/lib/api`) untuk backend Laravel + Sanctum. Bahasa dikurangi menjadi Indonesia (default) dan Inggris. Branding menjadi Telisik, SSO OIDC dan mode demo dihapus, port dev frontend menjadi 3000. |
| 2026-12-04 | Halaman project, anggota, dan tag memakai API baru (peran manager/developer/reporter). |
| 2026-12-04 | Folder & test case memakai API baru: enum string, editor rich text (Tiptap), langkah dapat diurutkan, template & custom field, lampiran via signed URL, komentar pada test case, import/export CSV (template XLSX lama dihapus). |
| 2026-12-04 | Test run memakai API baru: status run/case berbasis string (tambah `blocked`), pilih case per folder lalu simpan sekali, catat hasil langsung (status, durasi, catatan) termasuk bulk, assignee, lampiran bukti, riwayat hasil lintas run, export CSV/JSON/JUnit. Dashboard project memakai endpoint agregat baru. |
| 2026-12-05 | Halaman Bug baru (daftar dengan filter/urutan, form buat/ubah, lampiran, komentar), tombol "Buat bug" dari hasil run case yang gagal dengan isian otomatis, menu Bug di sidebar project, ringkasan bug aktif di dashboard. |
| 2026-12-05 | Pengaturan integrasi Jira Cloud di halaman Pengaturan project (test koneksi, mapping prioritas & status, webhook), panel Jira di detail bug (buat issue / tambah komentar dengan autocomplete issue, status sinkron, coba ulang, lepas tautan). |
| 2026-12-07 | Halaman bug publik tanpa login (`/[locale]/public/[slug]/bugs`, daftar dengan cari/filter/urutan/pagination dan detail) dengan layout publik terpisah; halaman aplikasi dipindah ke route group `(app)` (URL tetap); `DropdownLanguage` dipindah ke `components/`; kartu pengaturan halaman bug publik. |
| 2026-12-07 | Indikator loading: progress bar navigasi, `loading.tsx` per segmen, spinner di tabel/dashboard/pohon folder, dan `AsyncButton` (tombol otomatis loading & non-aktif selama aksi berjalan). Performa: context token dimemo dan efek halaman hanya bergantung pada status login (data tidak dimuat ulang 4–6×), GET identik yang sedang berjalan dibagi satu request, pohon folder tidak dimuat ulang saat berpindah folder, `optimizePackageImports` untuk HeroUI & lucide-react. |
| 2026-12-07 | Relasi bug ↔ test case/run case diperluas: tab Bug di run case bisa menautkan bug yang sudah ada dan melepas tautan, tawaran "Buat bug / Tautkan bug" setelah case ditandai Failed, buat bug massal untuk case gagal tanpa bug di editor run, bagian "Bug terkait" di halaman test case, pilihan test case dan daftar "Gagal di run" di form bug, serta kartu pengaturan "Bug otomatis" (default mati). |

### Referensi fitur

Beberapa fitur Fase 2 (exploratory session, script export, reports, dll.) terinspirasi secara konsep
dari [TestPlanIt](https://github.com/testplanit/testplanit) (AGPL-3.0). Tidak ada kode, skema
database, komponen, teks UI, maupun aset dari TestPlanIt yang disalin atau di-port. Semua
implementasi ditulis dari nol.
