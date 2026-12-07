# Telisik — perintah pengembangan lokal (tanpa Docker)
.PHONY: help setup db dev backend frontend preview queue scheduler test test-backend test-frontend e2e lint docs fresh seed

help: ## Tampilkan daftar perintah
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-15s\033[0m %s\n", $$1, $$2}'

db: ## Buat user & database PostgreSQL lokal (butuh sudo)
	sudo -u postgres psql < backend/database/sql/create-local-db.sql

setup: ## Install dependensi, .env, key, migrasi
	cd backend && composer run setup
	npm install
	cd frontend && npm install
	cd frontend && (test -f .env.local || cp .env.example .env.local)

dev: ## Jalankan semua: API, queue, scheduler, frontend
	cd backend && composer run dev

backend: ## Hanya API Laravel (http://localhost:8000)
	cd backend && php artisan serve --no-reload

frontend: ## Hanya frontend Next.js (http://localhost:3000)
	cd frontend && npm run dev

preview: ## Frontend mode produksi (build + start, http://localhost:3000)
	cd frontend && npm run build && npm run start

queue: ## Worker queue (driver database)
	cd backend && php artisan queue:work

scheduler: ## Scheduler Laravel
	cd backend && php artisan schedule:work

fresh: ## Reset database + data demo (MENGHAPUS semua data)
	cd backend && php artisan migrate:fresh --seed

seed: ## Tambah data demo ke database yang sudah dimigrasi
	cd backend && php artisan db:seed

test: test-backend test-frontend ## Semua test

test-backend: ## Test Pest (database telisik_test)
	cd backend && php artisan test

test-frontend: ## Test Vitest + typecheck
	npx vitest run
	cd frontend && npm run typecheck

e2e: ## Playwright E2E (menjalankan API :8100 & frontend :3100, database telisik_test DIRESET)
	npm run e2e

lint: ## Pint + ESLint + Prettier
	cd backend && vendor/bin/pint --test
	npm run lint
	npm run format:check

docs: ## Generate dokumentasi API (Scribe) di http://localhost:8000/docs
	cd backend && php artisan scribe:generate
