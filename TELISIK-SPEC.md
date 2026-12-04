# PERAN
Kamu adalah senior full-stack engineer yang ahli Laravel, PostgreSQL, Next.js, dan integrasi Jira Cloud.
Nama aplikasi: Telisik. Gunakan nama ini untuk branding, judul halaman, README, dan nama repo.
Folder kerja di laptop saya: `telisik/` (root monorepo).
Bangun Test Case Management System (TCMS) siap produksi dengan:
- FRONTEND berbasis UnitTCMS (https://github.com/kimatata/unittcms, folder `frontend/`, lisensi GPLv3)
- BACKEND baru Laravel + PostgreSQL
- Fitur tambahan yang TERINSPIRASI dari TestPlanIt (https://github.com/testplanit/testplanit)

# ATURAN LISENSI (WAJIB)
- Frontend UnitTCMS: boleh dimodifikasi; pertahankan file LICENSE (GPLv3) dan copyright notice,
  tambahkan catatan modifikasi beserta tanggal di README.
- TestPlanIt (AGPL-3.0): HANYA referensi fitur/konsep. DILARANG menyalin, mem-port, atau
  menerjemahkan kode, skema database, komponen, teks UI, maupun aset dari repo TestPlanIt.
  Semua implementasi fitur referensi harus ditulis dari nol (clean-room).

# PERSIAPAN REPOSITORY (kerjakan paling awal, sebelum analisis)
Saya sudah menjalankan langkah berikut secara manual (folder `telisik` sudah ada dan kosong):
  cd telisik
  git clone https://github.com/kimatata/unittcms.git .
  git remote remove origin
  git remote add origin https://github.com/brahmasyahdan/telisik.git
  git branch -M main
  git push -u origin main
Repo ini TIDAK terhubung ke repo asli dan tidak boleh ada pull request ke kimatata/unittcms.

Tugasmu pada repo ini:
1. Pastikan `git remote -v` hanya mengarah ke repo milik saya.
2. Pindahkan `backend/` bawaan UnitTCMS (Node.js) ke `reference/unittcms-backend/`.
   Folder ini HANYA referensi endpoint dan struktur data: jangan dijalankan, jangan di-deploy.
   Hapus setelah backend Laravel selesai dan semua endpoint terpetakan.
3. Buat project Laravel baru di `backend/`.
4. Pertahankan `frontend/`, file LICENSE, dan copyright notice asli.
   File Docker bawaan UnitTCMS (Dockerfile, docker-compose) dan folder `docs/` bawaan
   (situs dokumentasi Docusaurus UnitTCMS) dipindahkan ke `reference/` juga, jangan dipakai.
   File spesifikasi ini ada di root repo: `TELISIK-SPEC.md` — jangan dipindah atau dihapus. Workflow CI lama dan e2e lama dihapus/diganti setelah penggantinya dibuat.
5. Perbarui README: nama aplikasi, catatan "Frontend dimodifikasi dari UnitTCMS (GPLv3)"
   beserta tanggal, dan instruksi setup baru.
6. Commit per milestone dengan pesan yang jelas (conventional commits), push ke origin/main
   atau ke branch fitur jika saya minta.

# ARSITEKTUR
Monorepo:
  /backend    → Laravel (API-only)
  /frontend   → Next.js, diambil dari frontend UnitTCMS lalu disesuaikan
  /reference  → backend lama UnitTCMS (sementara, hanya referensi)

# LINGKUNGAN PENGEMBANGAN (TANPA DOCKER UNTUK SAAT INI)
- OS: Pop!_OS (Ubuntu 24.04). Sudah terpasang: PHP 8.4, Composer 2.9, Node 24,
  PostgreSQL 16 lokal (port 5432).
- JANGAN membuat atau mengandalkan Docker/docker-compose. Semua dijalankan langsung di host:
  - Backend: `php artisan serve` (port 8000)
  - Frontend: `npm run dev` (port 3000)
  - Queue: `php artisan queue:work` (driver database)
  - Scheduler: `php artisan schedule:work`
- Database: PostgreSQL lokal. Berikan perintah SQL untuk membuat user & database
  (mis. user `telisik`, database `telisik` dan `telisik_test`) dan isi .env.example sesuai itu.
- Queue, cache, dan session memakai driver `database` (tanpa Redis/Horizon).
  Tulis kode yang driver-agnostic agar nanti bisa pindah ke Redis tanpa ubah logika.
- Sediakan script praktis untuk menjalankan semuanya sekaligus (mis. `composer run dev`
  dengan concurrently, atau Makefile).
- Docker akan ditambahkan nanti sebagai milestone terpisah; jangan dikerjakan sekarang.
Komunikasi lewat REST API JSON (/api/v1/...). Tidak memakai Elasticsearch/MinIO;
pencarian memakai PostgreSQL full-text search, file memakai Laravel Filesystem (local/S3-compatible).

# FRONTEND (mengikuti stack UnitTCMS)
- Next.js 14 (App Router) + React 18 + TypeScript
- HeroUI (@heroui/react), Tailwind CSS 3, tailwind-variants, clsx, framer-motion, next-themes
- next-intl → bahasa Indonesia (default) + English
- ApexCharts / react-apexcharts, react-arborist, lucide-react, dayjs, boring-avatars
- Rich text editor untuk deskripsi/notes (pilih library yang kompatibel dengan HeroUI, mis. Tiptap)

Langkah frontend:
1. Pelajari struktur `frontend/` UnitTCMS: routing, layout, komponen, cara memanggil API.
2. Pertahankan tampilan dan komponen yang ada.
3. Ganti lapisan API → API client terpusat (NEXT_PUBLIC_API_URL, token Sanctum,
   penanganan error, 401 → login). Tipe TypeScript terpusat sesuai response Laravel.
4. Halaman baru wajib memakai gaya visual & komponen HeroUI yang sama.
5. Responsive penuh: sidebar → drawer di mobile, tabel → card list, uji di 360/768/1280px.

# BACKEND
- Laravel versi stabil terbaru (PHP 8.3+), API-only
- PostgreSQL 16+ (migration, FK, index, soft delete, tsvector + GIN index untuk pencarian)
- Laravel Sanctum, API Resource, Form Request, Policy, CORS
- Queue driver database (Redis/Horizon nanti, opsional); Scheduler
- Dokumentasi API (Scribe/OpenAPI); Testing Pest, Http::fake untuk integrasi eksternal

# FASE 1 – FITUR INTI (setara UnitTCMS)
1. Project + dashboard (jumlah test case per tipe/prioritas, progres test run).
2. Folder bertingkat & Test Case: judul, deskripsi, precondition, steps (action + expected,
   bisa diurutkan), tipe, prioritas, tag, lampiran. Duplikasi, pindah folder, import/export CSV.
3. Test Run: pilih test case, reuse di banyak run, status (Untested, Passed, Failed,
   Blocked, Retest, Skipped), komentar, lampiran bukti, eksekutor & waktu.
4. Member & Role: Manager, Developer, Reporter (+ Admin global).

# FASE 1 – FITUR WAJIB TAMBAHAN
## A. Manajemen Bug
- Field: judul, deskripsi, langkah reproduksi, expected vs actual, severity, prioritas,
  status (open, in progress, resolved, closed, reopened), environment, lampiran, reporter, assignee.
- Dibuat dari hasil test run Failed (auto-fill) atau dari temuan Exploratory Session.
- Flag `is_public` + `public_summary`.

## B. Integrasi Jira Cloud
- Pengaturan per project: base URL, email, API token (encrypted cast), project key,
  issue type, mapping severity → priority, mapping status Jira → status lokal, Test Connection.
- Dua mode: (1) Create Issue baru, (2) Add Comment ke issue/task yang ada (autocomplete issue key).
- Konten ADF + link balik, upload lampiran, simpan mapping & status sinkron.
- Sync status via webhook (verifikasi secret) + polling terjadwal.
- Semua lewat queued Job (retry, backoff), error tampil di UI.
- Desain sebagai adapter: interface `IssueTrackerProvider` dengan implementasi `JiraProvider`,
  agar nanti bisa ditambah GitHub Issues / Azure DevOps tanpa mengubah domain.

## C. Halaman Publik Daftar Bug
- /public/[projectSlug]/bugs dan detail, tanpa login, layout publik terpisah.
- Endpoint /api/v1/public/... hanya bug is_public = true dengan field aman.
- Jangan expose reporter/assignee, email, lampiran/komentar internal, token.
- Toggle per project, cari/filter/sort/pagination, rate limit, cache, SEO (opsi noindex).

# FASE 2 – FITUR REFERENSI TESTPLANIT (implementasi sendiri)
## D. Exploratory Testing Sessions
- Session: charter/misi, area yang diuji, timebox (durasi), tester, status (planned,
  in progress, completed).
- Timer berjalan + catatan bertimestamp (note, observasi, pertanyaan, bug) dengan
  screenshot/lampiran.
- Konversi temuan menjadi Bug atau Test Case dengan satu klik.
- Ringkasan sesi: durasi, jumlah temuan per jenis, bug yang dibuat.
- Kolaborasi: beberapa tester dalam satu sesi (cukup polling/refresh berkala;
  real-time via Laravel Reverb bersifat opsional).

## E. Script Export (QuickScript-like)
- Ubah test case (steps + expected) menjadi kerangka script otomasi.
- Target awal: Playwright (TS), Cypress, Selenium (Java/Python), pytest, Jest.
- Implementasi dengan template per framework di backend (mudah ditambah),
  output bisa di-copy atau diunduh (satu file / zip per folder).
- Opsional: tombol "Refine with AI" (lihat bagian H).

## F. Reports & Analytics
- Metrik eksekusi per run/project/periode: pass rate, distribusi status, tren harian/mingguan.
- Per tester: jumlah eksekusi, rata-rata durasi.
- Bug: jumlah per severity/status, bug per modul/folder, waktu rata-rata sampai resolved.
- Progres & estimasi sederhana: perkiraan tanggal selesai run berdasarkan laju eksekusi.
- Report builder sederhana: pilih metrik, filter (project, run, periode, tag), tipe chart,
  simpan sebagai report tersimpan. Export CSV dan PDF.

## G. Template, Custom Field & Test Case Berparameter
- Template test case per project dengan custom field (text, number, select, multi-select,
  date, checkbox), disimpan sebagai JSONB + definisi field.
- Test case berparameter: dataset (tabel baris × kolom) dengan placeholder di steps
  (mis. {{username}}); saat ditambahkan ke test run, dibuat satu eksekusi per baris dataset.

## H. Fitur AI (opsional, bisa dimatikan)
- Provider configurable: OpenAI, Anthropic Claude, Google Gemini, Ollama (lokal).
  API key terenkripsi per workspace/project.
- Generate test case dari: issue Jira (ambil via integrasi), teks requirement, atau dokumen
  yang diunggah. Hasil berupa draft yang harus di-review sebelum disimpan.
- Auto Tag: saran tag untuk test case, run, dan session.
- Refine Script Export dengan AI.
- Semua call AI lewat queue, dengan batas token dan log penggunaan.

## I. Pencarian Lanjutan
- Full-text search PostgreSQL (tsvector + GIN) lintas test case, bug, session, hasil run.
- Filter kombinasi + saran query; tombol pencarian global (Ctrl+K) di frontend.

## J. Import Hasil Automation
- API token per project.
- Endpoint upload hasil JUnit XML → otomatis membuat/memperbarui test run,
  mencocokkan test case berdasarkan nama/ID eksternal.
- Contoh penggunaan di CI (GitHub Actions / GitLab CI) di README.

# KEAMANAN & KUALITAS
- Validasi upload, file privat via signed URL, audit log, soft delete.
- Seeder: 1 project, folder, 20 test case (2 berparameter), 2 test run, 10 bug (5 publik),
  2 exploratory session, 1 report tersimpan.

# CARA KERJA & DELIVERABLE
1. Kerjakan PERSIAPAN REPOSITORY terlebih dahulu dan laporkan hasilnya.
2. Sebelum menulis kode fitur, tampilkan:
   a. Analisis frontend UnitTCMS (halaman, komponen, endpoint yang dipanggil)
   b. Pemetaan endpoint & model dari `reference/unittcms-backend/` ke rancangan Laravel
   c. ERD PostgreSQL lengkap (Fase 1 & 2)
   d. Daftar endpoint API
   Tunggu konfirmasi saya.
3. Milestone:
   FASE 1
   M0 Persiapan repository (struktur folder, README awal, LICENSE)
   M1 Monorepo, setup lokal (PostgreSQL, .env, script dev), auth Sanctum, API client frontend
   M2 Project & Member/Role
   M3 Folder & Test Case (+ template/custom field dasar)
   M4 Test Run & Dashboard
   M5 Bug Management
   M6 Integrasi Jira
   M7 Halaman publik
   M8 Responsive polish, testing, README, hapus folder reference/
   FASE 2
   M9  Exploratory Sessions
   M10 Reports & Analytics
   M11 Test case berparameter, pencarian lanjutan, import JUnit
   M12 Script Export + fitur AI (opsional)
   NANTI (hanya jika saya minta)
   M13 Docker / docker-compose untuk deployment
4. Setiap akhir milestone: ringkasan perubahan, perintah menjalankan, hasil test, lalu commit & push.
5. README: instalasi lokal tanpa Docker (langkah demi langkah di Ubuntu/Pop!_OS), .env.example backend & frontend, Jira API token,
   webhook Jira, konfigurasi provider AI, contoh import JUnit dari CI, catatan lisensi.