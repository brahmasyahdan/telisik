-- Telisik: buat user & database PostgreSQL untuk pengembangan lokal.
-- Jalankan sebagai superuser:
--   sudo -u postgres psql < backend/database/sql/create-local-db.sql
-- Ganti password untuk lingkungan selain lokal.

CREATE USER telisik WITH PASSWORD 'telisik';
CREATE DATABASE telisik OWNER telisik ENCODING 'UTF8';
CREATE DATABASE telisik_test OWNER telisik ENCODING 'UTF8';
