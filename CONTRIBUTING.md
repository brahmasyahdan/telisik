# Kontribusi ke Telisik

Repo ini adalah fork mandiri dari UnitTCMS dan **tidak** terhubung ke repo asli.
Jangan membuat pull request ke `kimatata/unittcms`.

## Alur kerja

1. Buat branch dari `main` (mis. `feat/m5-bug-management`).
2. Commit memakai [Conventional Commits](https://www.conventionalcommits.org/):
   `feat:`, `fix:`, `chore:`, `docs:`, `test:`, `refactor:`.
3. Pastikan semua pemeriksaan lulus sebelum push:

   ```bash
   make lint
   make test
   ```

4. Buka pull request ke `main` di `brahmasyahdan/telisik`.

## Aturan lisensi

- Frontend berasal dari UnitTCMS (GPLv3): pertahankan LICENSE dan copyright notice.
- TestPlanIt (AGPL-3.0) **hanya** referensi konsep fitur. Dilarang menyalin, mem-port, atau
  menerjemahkan kode, skema database, komponen, teks UI, maupun aset dari repo TestPlanIt.

## Gaya kode

- Backend: Laravel Pint (`vendor/bin/pint`), test dengan Pest.
- Frontend: ESLint + Prettier, test dengan Vitest. Komponen baru memakai HeroUI dan
  semua teks UI lewat `messages/id.json` dan `messages/en.json`.
