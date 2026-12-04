# Telisik

Telisik adalah Test Case Management System (TCMS) self-hosted untuk mengelola test case, test run,
bug, dan sesi exploratory testing, dengan integrasi Jira Cloud.

> **Status:** M0 (persiapan repository). Backend Laravel masih berupa kerangka kosong dan frontend
> masih memanggil API lama UnitTCMS. Instruksi setup di bawah adalah target setelah M1 selesai.

## Struktur repository

```
telisik/
├── backend/      Laravel 13 (API-only, PostgreSQL) — backend baru Telisik
├── frontend/     Next.js 14 + HeroUI — dimodifikasi dari frontend UnitTCMS
├── reference/    Kode lama UnitTCMS, HANYA referensi (dihapus di milestone M8)
│   ├── unittcms-backend/   backend Node.js/Express lama (jangan dijalankan/di-deploy)
│   ├── unittcms-docker/    Dockerfile, docker-compose, entrypoint lama (tidak dipakai)
│   └── unittcms-docs/      situs dokumentasi Docusaurus lama (tidak dipakai)
├── TELISIK-SPEC.md         spesifikasi proyek
└── LICENSE                 GNU GPL v3
```

## Kebutuhan

Pengembangan lokal berjalan langsung di host, tanpa Docker (Docker menyusul di milestone terpisah).

- Ubuntu 24.04 / Pop!_OS
- PHP 8.3+ dengan ekstensi `pdo_pgsql`, `mbstring`, `xml`, `curl`, `zip`, `bcmath`, `intl`
- Composer 2
- Node.js 24+
- PostgreSQL 16+

## Setup lokal (target M1)

### 1. Database PostgreSQL

```bash
sudo -u postgres psql <<'SQL'
CREATE USER telisik WITH PASSWORD 'telisik';
CREATE DATABASE telisik OWNER telisik;
CREATE DATABASE telisik_test OWNER telisik;
SQL
```

Ganti password `telisik` untuk lingkungan selain lokal.

### 2. Backend

```bash
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate --seed
php artisan serve            # http://localhost:8000
```

Proses pendukung (terminal terpisah):

```bash
php artisan queue:work       # queue driver database
php artisan schedule:work    # scheduler
```

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env.local   # NEXT_PUBLIC_API_URL=http://localhost:8000/api/v1
npm run dev                  # http://localhost:3000
```

Script untuk menjalankan semuanya sekaligus akan ditambahkan di M1.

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

### Referensi fitur

Beberapa fitur Fase 2 (exploratory session, script export, reports, dll.) terinspirasi secara konsep
dari [TestPlanIt](https://github.com/testplanit/testplanit) (AGPL-3.0). Tidak ada kode, skema
database, komponen, teks UI, maupun aset dari TestPlanIt yang disalin atau di-port. Semua
implementasi ditulis dari nol.
