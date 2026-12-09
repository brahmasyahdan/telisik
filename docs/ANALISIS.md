# Telisik — Analisis Awal (sebelum M1)

Dokumen ini adalah hasil langkah 2 di `TELISIK-SPEC.md`. Isinya analisis frontend UnitTCMS, pemetaan
backend lama, ERD, dan daftar endpoint. Semua keputusan di §0 (K1–K8) **disetujui pada 2026-12-04**.

Basis: UnitTCMS commit `85513a2`. Tanggal: 2026-12-04.

---

## 0. Keputusan (disetujui)

| # | Topik | Kondisi UnitTCMS | Usulan |
|---|-------|------------------|--------|
| K1 | Format JSON | Key camelCase campuran dengan PascalCase relasi Sequelize (`Steps`, `RunCases`, `Tags`). Enum disimpan sebagai **indeks integer** (`status: 2` = failed). | Key **snake_case** (konvensi Laravel) dan enum berupa **string** (`"status": "failed"`). Status `blocked` wajib ditambahkan, dan dengan indeks integer urutan enum lama akan bergeser. Semua tipe TS ditulis ulang terpusat di `frontend/types/api/`. |
| K2 | Bahasa | 6 bahasa (de, en, fr, pt-BR, zh-CN, ja), default `en`. | Hanya **`id` (default) + `en`**. Lima bahasa lain dihapus karena setiap fitur baru harus diterjemahkan ke semuanya. |
| K3 | SSO OIDC | Ada (`/users/oidc/*`). | **Ditunda.** Tidak ada di spec. UI dan endpoint SSO dihapus dulu, bisa ditambahkan nanti dengan Laravel Socialite. |
| K4 | Import test case | Excel (.xlsx/.xls). | **CSV** sesuai spec. Template unduhan diganti CSV. |
| K5 | Port frontend | `next dev -p 8000` (bentrok dengan Laravel). | Frontend dipindah ke **3000**, backend tetap 8000. |
| K6 | Auth | JWT di `localStorage` (`unittcms-auth-token`), masa berlaku dicek di klien. | **Sanctum personal access token** (Bearer), disimpan di localStorage dengan key `telisik-auth-token`, kedaluwarsa server-side (`expiration` Sanctum). Respons 401 mengarahkan ke login. |
| K7 | "Workspace" untuk AI | UnitTCMS tidak mengenal workspace. | Satu instance Telisik = satu workspace. Setelan AI global (`project_id = null`) bisa ditimpa per project. |
| K8 | Field mati | `cases.state` selalu 0 dan tidak dipakai di UI. `runs.configurations` selalu 0. | Keduanya **dibuang**. |

---

## a. Analisis frontend UnitTCMS

### Stack aktual
Next.js `^14.2.24` (App Router, `output: 'standalone'`), React 18.3, TypeScript 5.7, HeroUI 2.6,
Tailwind 3.4, next-intl 3.26, react-apexcharts, react-arborist, lucide-react, dayjs, boring-avatars.
Belum ada rich text editor: deskripsi masih berupa `<Textarea>` biasa. Unit test memakai Vitest dari
root repo (`vitest.config.ts`, alias `@` → `frontend/`).

### Routing (`src/app/[locale]/…`, `localePrefix: 'always'`)

| Route | Komponen utama | Endpoint lama yang dipanggil |
|-------|----------------|------------------------------|
| `/` | `LandingPage`, `PaneMainTitle`, `PaneMainFeatures`, `DemoImage` | – |
| `/account` | `AccountPage` (profil + daftar project milik user) | `GET /projects?onlyUserProjects=true` |
| `/account/signin`, `/signup` | `authPage`, `authControl`, `validate` | `POST /users/signin`, `POST /users/signup`, `GET /users/oidc/enabled` |
| `/account/sso-callback` | – | `GET /users/oidc/login` (redirect) |
| `/account/settings` | `ProfileSettingsPage` | `PUT /users/username`, `PUT /users/password`, `PUT /users/locale`, `POST/DELETE /users/avatar` |
| `/admin` | `AdminPage`, `UsersTable`, `PasswordResetDialog` | `GET /users`, `PUT /users/:id/role`, `PUT /users/:id/password` |
| `/health` | `HealthPage` | `GET /health` |
| `/projects` | `ProjectsPage`, `ProjectsTable`, `ProjectDialog` | `GET/POST /projects` |
| `/projects/[id]/home` | `ProjectHome`, 3 chart (`TestTypesDonutChart`, `TestPriorityDonutChart`, `TestProgressColumnChart`), agregasi di klien (`aggregate.ts`) | `GET /home/:projectId` (seluruh project + folder + case + run + run case) |
| `/projects/[id]/folders` | `FoldersPane` (react-arborist), `FolderDialog`, `FolderEditMenu`, `ResizablePane` | `GET/POST /folders`, `PUT/DELETE /folders/:id`, `POST /folders/:id/clone` |
| `…/folders/[fid]/cases` | `CasesPane`, `TestCaseTable`, `TestCaseFilter`, `CaseDialog`, `CaseMoveDialog`, `CaseImportDialog` | `GET /cases?folderId`, `POST /cases`, `POST /cases/bulkdelete`, `POST /cases/clone`, `PUT /cases/move`, `POST /cases/import`, `GET /cases/download` |
| `…/cases/[cid]` | `CaseEditor`, `CaseStepsEditor`, `CaseTagsEditor`, `AttachmentsEditor`, `Comments` | `GET/PUT /cases/:id`, `POST /steps/update`, `POST /casetags/update`, `POST /attachments`, `DELETE /attachments/:id`, `GET /attachments/download/:id`, `/comments` |
| `/projects/[id]/runs` | `RunsPage`, `RunsTable`, `RunDialog` | `GET/POST /runs`, `DELETE /runs/:id` |
| `…/runs/[rid]` | `RunEditor`, `TestCaseSelector`, `TestRunFilter`, `RunCaseStatus`, `AssigneePicker`, `RunPregressDonutChart` | `GET/PUT /runs/:id`, `GET /cases/byproject`, `GET /runcases`, `POST /runcases/update`, `POST /runcases/assignee`, `GET /members?includeOwner`, `GET /runs/download/:id?type=xml\|json\|csv` |
| `…/runs/[rid]/cases/[cid]` | `DetailPane`, `CaseDetail`, `RunCaseAttachments`, `Comments` | `GET /cases/:id`, `/runcaseattachments`, `/comments` |
| `/projects/[id]/members` | `MembersPage`, `MembersTable`, `AddMemberDialog`, `CandidatesTable` | `GET/POST/PUT/DELETE /members`, `GET /users/search` |
| `/projects/[id]/settings` | `SettingsPage`, `ProjectTagsManager` | `PUT/DELETE /projects/:id`, `/tags` CRUD |

### Pola pemanggilan API (yang akan diganti di M1)
- **66 pemanggilan `fetch()` tersebar di 19 file.** File `*Control.ts` di `utils/` dan di folder halaman
  membangun URL `${Config.apiServer}/…` dan header `Authorization: Bearer` sendiri-sendiri. Belum ada
  client terpusat, penanganan error hanya `console.error`, dan 401 tidak ditangani.
- `config/config.ts` menentukan base URL dari `NEXT_PUBLIC_BACKEND_ORIGIN`, dengan fallback `/api`
  (dulu backend dan frontend disajikan satu proses lewat `entrypoint.js`).
- `TokenProvider` (Context) menyimpan token dan memanggil `GET /members/check` untuk mengambil peran user
  di semua project. Guard UI memakai `isProjectOwner/Manager/Developer/Reporter`.
- Gambar lampiran dimuat langsung dari `${apiServer}/uploads/<filename>`, file **publik** tanpa auth.
  Ini harus diganti signed URL.
- Enum disimpan di `config/selection.ts` sebagai array; nilai dari API adalah indeks array tersebut.

### Kondisi responsive
Header sudah punya `NavbarMenuToggle` untuk mobile. Sidebar project, panel folder (`ResizablePane`),
dan semua tabel HeroUI `Table` belum responsif. Pekerjaan responsive dijadwalkan di M8, tetapi halaman
baru langsung dibuat responsif.

### Rencana perubahan frontend (ringkas)
1. `frontend/lib/api/client.ts` adalah satu wrapper `fetch` untuk base URL `NEXT_PUBLIC_API_URL`.
   Wrapper ini menangani token, `Accept: application/json`, error 422 (validasi) ke form, 401 ke logout
   dan redirect `/{locale}/account/signin`, serta 403/404/500 ke toast.
2. Modul per resource (`lib/api/projects.ts`, `cases.ts`, …) menggantikan `*Control.ts`.
3. Tipe terpusat `types/api/*.ts` mengikuti API Resource Laravel.
4. Komponen dan tampilan HeroUI tetap dipakai. Yang diubah hanya lapisan data.

---

## b. Pemetaan backend lama → Laravel

### Model

| Sequelize (SQLite) | Laravel / PostgreSQL | Catatan |
|--------------------|----------------------|---------|
| `users` (role int 0=admin/1=user, avatarPath, locale) | `users` (`is_admin` bool, `avatar_path`, `locale`) | `username` → `name`. Soft delete. |
| `projects` (userId owner, isPublic) | `projects` (`owner_id`, `is_public`, `slug`, `public_bugs_enabled`, …) | `slug` dibutuhkan halaman publik. |
| `members` (role int 0/1/2) | `project_members` (`role` enum string) | Unique `(project_id, user_id)`. |
| `folders` (parentFolderId) | `folders` (`parent_id`, `position`) | Cascade ke subfolder. |
| `cases` + `steps` + `caseSteps` (many-to-many!) | `test_cases` + `test_case_steps` (one-to-many, `position`) | Step lama pada praktiknya milik satu case, jadi pivot dihapus. |
| `tags` + `caseTags` | `tags` + `taggables` (polymorphic) | Tag juga dipakai untuk run dan session (Auto Tag). |
| `attachments` + `caseAttachments` + `runCaseAttachments` | `attachments` (polymorphic `attachable`) | Disk Laravel Filesystem, signed URL. |
| `runs` (state int) | `test_runs` (`status` enum string) | |
| `runCases` (status int, assigneeUserId) | `test_run_cases` + `test_run_results` | Riwayat eksekusi disimpan terpisah untuk laporan per tester dan tren. |
| `comments` (commentableType `Case\|Run\|RunCase`) | `comments` (morph map `test_case\|test_run\|test_run_case\|bug\|session`) | |

### Peran dan otorisasi
Middleware Express `verifyProject{Visible,Reporter,Developer,Manager}From{Project,Folder,Case,Run,RunCase,Commentable}Id`
(18 varian) digantikan oleh **Policy** Laravel per model, ditambah helper
`ProjectRole::atLeast(Reporter|Developer|Manager)`. Hierarki: Owner ≥ Manager > Developer > Reporter.
Admin global bisa mengakses semua project.

| Aksi | Lama | Baru |
|------|------|------|
| Lihat project/case/run | visible (`isPublic` atau anggota) | `ProjectPolicy@view` |
| CRUD folder, case, step, tag | Developer | `…Policy@create/update/delete` (Developer+) |
| CRUD run, ubah status run case, komentar, lampiran bukti | Reporter | Reporter+ |
| Assign run case, kelola member | Manager | Manager+ |
| Edit/hapus project | Owner | Owner atau Admin |
| Kelola user | Admin | `Gate::before` admin |

### Endpoint lama → baru

| Lama (Express) | Baru (`/api/v1`) |
|----------------|------------------|
| `POST /users/signup`, `/signin` | `POST /auth/register`, `POST /auth/login` (+ `POST /auth/logout`, `GET /auth/me`) |
| `GET /users/oidc/*` | ditunda (K3) |
| `GET /users` · `PUT /users/:id/role` · `PUT /users/:id/password` | `GET /admin/users` · `PATCH /admin/users/{user}` · `POST /admin/users/{user}/reset-password` |
| `GET /users/find/:id` | `GET /users/{user}` |
| `GET /users/search?projectId&search` | `GET /projects/{project}/member-candidates?q=` |
| `PUT /users/username`, `/password`, `/locale` | `PATCH /me` · `PUT /me/password` |
| `POST/DELETE /users/avatar` | `POST/DELETE /me/avatar` |
| `GET /projects?onlyUserProjects` · `POST` · `GET/PUT/DELETE /:id` | `GET /projects?scope=mine` · `POST /projects` · `GET/PATCH/DELETE /projects/{project}` |
| `GET /home/:projectId` (seluruh pohon data) | `GET /projects/{project}/dashboard` (agregat dihitung SQL di server) |
| `GET /members/check` | `GET /me/project-roles` |
| `GET/POST/PUT/DELETE /members?projectId&userId` | `GET/POST /projects/{project}/members` · `PATCH/DELETE /projects/{project}/members/{member}` |
| `GET/POST /folders?projectId` · `PUT/DELETE /:id` · `POST /:id/clone` | `GET/POST /projects/{project}/folders` · `PATCH/DELETE /folders/{folder}` · `POST /folders/{folder}/duplicate` |
| `GET /cases?folderId` | `GET /folders/{folder}/cases` |
| `GET /cases/byproject?projectId&runId…` | `GET /projects/{project}/cases` (filter, dipakai selector run) |
| `GET/POST /cases` · `PUT /cases/:id` | `GET /cases/{case}` · `POST /folders/{folder}/cases` · `PATCH /cases/{case}` |
| `POST /steps/update?caseId` (diff editState) | `PUT /cases/{case}/steps` (ganti seluruh daftar terurut) |
| `POST /casetags/update` | `PUT /cases/{case}/tags` |
| `POST /cases/bulkdelete` · `/clone` · `PUT /cases/move` | `POST /projects/{project}/cases/bulk` (`action: delete\|duplicate\|move`) |
| `POST /cases/import` (xlsx) · `GET /cases/download?type=json\|csv` | `POST /folders/{folder}/cases/import` (CSV) · `GET /folders/{folder}/cases/export?format=csv\|json` |
| `POST /attachments?parentCaseId` · `DELETE /:id` · `GET /download/:id` · `/uploads/*` statis | `POST /cases/{case}/attachments` · `DELETE /attachments/{attachment}` · `GET /attachments/{attachment}/url` (signed) |
| `GET/POST /runs?projectId` · `GET/PUT/DELETE /runs/:id` | `GET/POST /projects/{project}/runs` · `GET/PATCH/DELETE /runs/{run}` |
| `GET /runs/download/:id?type=xml\|json\|csv` | `GET /runs/{run}/export?format=junit\|json\|csv` |
| `GET /runcases?runId` · `POST /runcases/update` (diff) | `GET /runs/{run}/cases` · `PUT /runs/{run}/cases` (set case dalam run) |
| (status diubah via `/runcases/update`) | `POST /run-cases/{runCase}/results` (catat eksekusi, status, durasi) |
| `POST /runcases/assignee` | `PATCH /runs/{run}/cases/assignee` (bulk) |
| `/runcaseattachments` | `GET/POST /run-cases/{runCase}/attachments` |
| `/comments?commentableType&commentableId` | `GET/POST /{type}/{id}/comments` · `PATCH/DELETE /comments/{comment}` |
| `/tags?projectId` | `GET/POST /projects/{project}/tags` · `PATCH/DELETE /tags/{tag}` |
| `GET /health` | `GET /health` (DB, queue, storage) |

---

## c. ERD PostgreSQL (Fase 1 & 2)

Konvensi yang berlaku untuk semua tabel:
- PK `bigint` identity. Semua FK diberi index. `timestamps` di semua tabel. `deleted_at` (soft delete)
  ada di tabel yang ditandai ✝.
- Enum disimpan sebagai `varchar` + `CHECK` constraint dan dipetakan ke PHP backed enum.
- Kolom `search_vector tsvector GENERATED ALWAYS AS (...) STORED` + **GIN index** memakai konfigurasi
  `'simple'`, karena PostgreSQL tidak punya stemmer bahasa Indonesia dan data campuran id/en.
- Tabel infrastruktur Laravel (`jobs`, `job_batches`, `failed_jobs`, `cache`, `cache_locks`, `sessions`,
  `password_reset_tokens`, `personal_access_tokens`) tidak digambar.

```mermaid
erDiagram
  users ||--o{ projects : owns
  users ||--o{ project_members : "is member"
  projects ||--o{ project_members : has
  projects ||--o{ folders : has
  folders ||--o{ folders : "parent of"
  folders ||--o{ test_cases : contains
  projects ||--o{ case_templates : has
  projects ||--o{ custom_fields : defines
  case_templates ||--o{ case_template_fields : has
  custom_fields ||--o{ case_template_fields : "used in"
  case_templates ||--o{ test_cases : shapes
  test_cases ||--o{ test_case_steps : has
  test_cases ||--o| test_case_datasets : "parameterized by"
  test_case_datasets ||--o{ test_case_dataset_rows : has
  projects ||--o{ tags : has
  tags ||--o{ taggables : "applied via"
  projects ||--o{ test_runs : has
  test_runs ||--o{ test_run_cases : includes
  test_cases ||--o{ test_run_cases : "executed as"
  test_case_dataset_rows ||--o{ test_run_cases : "one per row"
  test_run_cases ||--o{ test_run_results : "history"
  users ||--o{ test_run_results : executes
  projects ||--o{ bugs : has
  test_run_cases ||--o{ bugs : "failed result raises"
  exploratory_session_entries ||--o| bugs : "converted to"
  folders ||--o{ bugs : "module"
  projects ||--o| issue_tracker_connections : configures
  issue_tracker_connections ||--o{ external_issue_links : tracks
  bugs ||--o{ external_issue_links : "linked to"
  projects ||--o{ exploratory_sessions : has
  exploratory_sessions ||--o{ exploratory_session_testers : has
  exploratory_sessions ||--o{ exploratory_session_entries : logs
  projects ||--o{ saved_reports : has
  projects ||--o{ ai_settings : "overrides"
  projects ||--o{ ai_requests : logs
  projects ||--o{ automation_imports : receives
  test_runs ||--o{ automation_imports : "created/updated by"
  attachments }o--|| users : "uploaded by"
  comments }o--|| users : "written by"
  audit_logs }o--o| users : "actor"
```

### Definisi tabel

**Fase 1: inti**

| Tabel | Kolom |
|-------|-------|
| `users` ✝ | id, name, email (unique), password, is_admin bool, locale varchar(10) default 'id', avatar_path?, email_verified_at?, remember_token |
| `projects` ✝ | id, owner_id → users, name, slug (unique), description text?, is_public bool (terlihat oleh semua user login, seperti UnitTCMS), public_bugs_enabled bool, public_bugs_noindex bool default true, settings jsonb |
| `project_members` | id, project_id, user_id, role (`manager\|developer\|reporter`), unique(project_id,user_id) |
| `folders` ✝ | id, project_id, parent_id? → folders (cascade), name, description?, position int |
| `case_templates` | id, project_id, name, is_default bool |
| `custom_fields` | id, project_id, key (unique per project), label, type (`text\|number\|select\|multi_select\|date\|checkbox`), options jsonb (pilihan select), is_required bool, position |
| `case_template_fields` | id, case_template_id, custom_field_id, position, unique pair |
| `test_cases` ✝ | id, project_id, folder_id, case_template_id?, external_id? (untuk JUnit, unique per project), title, description (HTML Tiptap), preconditions?, expected_result?, content_mode (`text\|steps`), type (13 nilai UnitTCMS), priority (`critical\|high\|medium\|low`), automation_status, custom_values jsonb, is_parameterized bool, created_by, updated_by, **search_vector** |
| `test_case_steps` | id, test_case_id, position, action text, expected text?, unique(test_case_id, position) DEFERRABLE |
| `tags` | id, project_id, name, unique(project_id, lower(name)) |
| `taggables` | tag_id, taggable_type (`test_case\|test_run\|exploratory_session`), taggable_id, PK gabungan |
| `test_runs` ✝ | id, project_id, name, description?, status (`new\|in_progress\|under_review\|rejected\|done\|closed`), source (`manual\|junit`), due_date?, started_at?, completed_at?, created_by |
| `test_run_cases` | id, test_run_id, test_case_id, dataset_row_id? → test_case_dataset_rows, parameters jsonb (snapshot nilai baris), status (`untested\|passed\|failed\|blocked\|retest\|skipped`), assignee_id?, last_executed_by?, last_executed_at?, unique(test_run_id, test_case_id, dataset_row_id) NULLS NOT DISTINCT |
| `test_run_results` | id, test_run_case_id, status, executed_by?, executed_at, duration_seconds?, note?, **search_vector** (note) |
| `comments` ✝ | id, commentable_type, commentable_id, user_id?, body text |
| `attachments` ✝ | id, attachable_type, attachable_id, disk, path, original_name, mime_type, size_bytes, title?, uploaded_by |
| `audit_logs` | id, user_id?, project_id?, auditable_type, auditable_id, event, old_values jsonb, new_values jsonb, ip, user_agent, created_at (index (auditable_type, auditable_id), (project_id, created_at)) |

**Fase 1: bug, Jira, publik**

| Tabel | Kolom |
|-------|-------|
| `bugs` ✝ | id, project_id, number (urut per project, unique(project_id, number)), title, description?, steps_to_reproduce?, expected_result?, actual_result?, severity (`critical\|major\|minor\|trivial`), priority, status (`open\|in_progress\|resolved\|closed\|reopened`), environment?, reporter_id, assignee_id?, folder_id? (modul), test_case_id?, test_run_case_id?, exploratory_session_entry_id?, is_public bool, public_summary text?, resolved_at?, closed_at?, **search_vector**; index (project_id, is_public, status) |
| `issue_tracker_connections` | id, project_id, provider (`jira`), is_enabled, base_url, email, api_token (encrypted cast), project_key, issue_type, severity_priority_map jsonb, status_map jsonb, webhook_secret (encrypted), last_polled_at?, last_error?, unique(project_id, provider) |
| `external_issue_links` | id, issue_tracker_connection_id, linkable_type, linkable_id (bug), mode (`create\|comment`), external_key, external_id?, external_url, external_status?, sync_state (`pending\|synced\|failed`), last_error text?, attempts int, last_synced_at?; index (connection_id, external_key) |

**Fase 2**

| Tabel | Kolom |
|-------|-------|
| `exploratory_sessions` ✝ | id, project_id, title, charter text, areas text?, timebox_minutes, status (`planned\|in_progress\|completed`), started_at?, completed_at?, elapsed_seconds int (akumulasi saat pause), timer_resumed_at?, created_by, **search_vector** |
| `exploratory_session_testers` | exploratory_session_id, user_id, joined_at, PK gabungan |
| `exploratory_session_entries` ✝ | id, exploratory_session_id, author_id, type (`note\|observation\|question\|bug`), body text, offset_seconds int, converted_test_case_id?, **search_vector** (relasi bug lewat `bugs.exploratory_session_entry_id`) |
| `test_case_datasets` | id, test_case_id (unique), columns jsonb (`["username","password"]`) |
| `test_case_dataset_rows` | id, test_case_dataset_id, position, values jsonb (`{"username":"budi"}`) |
| `saved_reports` ✝ | id, project_id, owner_id?, name, description?, metric, chart_type (`bar\|horizontal_bar\|line\|area\|table`), filters jsonb (periode/from/to, interval, run_ids, tag_ids), is_shared bool |
| `ai_settings` | id, project_id? (null = global), is_enabled, provider (`openai\|anthropic\|gemini\|ollama`), model, api_key (encrypted)?, base_url?, max_tokens_per_request, monthly_token_budget?, unique(project_id) NULLS NOT DISTINCT |
| `ai_requests` | id, project_id?, user_id, feature (`generate_cases\|auto_tag\|refine_script`), provider, model, status (`queued\|running\|succeeded\|failed`), input jsonb, output jsonb? (draft untuk direview), prompt_tokens, completion_tokens, error?, finished_at? |
| `automation_imports` | id, project_id, test_run_id?, format (`junit`), source_token_id? → personal_access_tokens, status (`queued\|processed\|failed`), stats jsonb (matched/created/unmatched), error?, attachment (file XML via `attachments`) |

Token API per project (fitur J) memakai **Sanctum `personal_access_tokens` dengan `tokenable` = Project**
dan ability `automation:import`, jadi tidak perlu tabel baru. Template Script Export (fitur E) berupa file
Blade/stub di `backend/resources/script-templates/{framework}`, tidak disimpan di DB.

---

## d. Daftar endpoint API (`/api/v1`)

Semua respons memakai format JSON API Resource (`{ data, meta?, links? }`). Error validasi mengikuti
format standar Laravel 422 `{ message, errors }`. Daftar memakai pagination (`?page`, `?per_page`) dan
filter `?filter[...]`, `?sort=`.

### M1: Auth dan akun
```
POST   /auth/register            POST /auth/login           POST /auth/logout
GET    /auth/me                  PATCH /me                  PUT  /me/password
POST   /me/avatar                DELETE /me/avatar          GET  /me/project-roles
GET    /health
GET    /admin/users              PATCH /admin/users/{user}  POST /admin/users/{user}/reset-password
GET    /users/{user}
```
### M2: Project dan member
```
GET|POST         /projects                        (?scope=mine|all)
GET|PATCH|DELETE /projects/{project}
GET              /projects/{project}/dashboard
GET|POST         /projects/{project}/members
PATCH|DELETE     /projects/{project}/members/{member}
GET              /projects/{project}/member-candidates?q=
GET|POST         /projects/{project}/tags         PATCH|DELETE /tags/{tag}
```
### M3: Folder, test case, template (terimplementasi)
```
GET|POST         /projects/{project}/folders      (daftar datar: parent_id, position, cases_count)
GET|PATCH|DELETE /folders/{folder}                POST /folders/{folder}/duplicate (rekursif, tanpa lampiran)
GET|POST         /folders/{folder}/cases          (q, priority[], type[], automation_status[], tag_ids[], include_subfolders, sort, per_page≤500)
GET              /projects/{project}/cases        (lintas folder, filter sama + folder_id)
GET|PATCH|DELETE /cases/{case}                    POST /cases/{case}/duplicate
                 PATCH /cases/{case} menerima `steps` (ganti semua), `tag_ids`, `folder_id`, `custom_values`
POST             /projects/{project}/cases/bulk   (delete|duplicate|move)
POST             /folders/{folder}/cases/import   GET /folders/{folder}/cases/export?format=csv|json
GET              /test-cases/csv-template
POST             /cases/{case}/attachments        DELETE /attachments/{attachment}
GET              /attachments/{attachment}/url    (signed URL baru, 30 menit)
GET              /files/{attachment}              (rute bertanda tangan, stream file; ?inline=1 untuk gambar/PDF)
GET|POST         /projects/{project}/case-templates   PATCH|DELETE /case-templates/{template}
GET|POST         /projects/{project}/custom-fields    PATCH|DELETE /custom-fields/{field}
GET|POST         /cases/{case}/comments           PATCH|DELETE /comments/{comment} (penulis/Admin)
```
Catatan implementasi:
- `PUT /cases/{case}/steps` dan `PUT /cases/{case}/tags` digabung ke `PATCH /cases/{case}` agar
  satu klik "Simpan" = satu request atomik.
- Lampiran GET dibaca dari `GET /cases/{case}` (field `attachments`).
- Rich text (deskripsi, prakondisi, expected result, langkah, komentar) disanitasi di server
  (`App\Support\RichText`, symfony/html-sanitizer); frontend memakai Tiptap.
- CSV: satu baris = satu langkah; baris berurutan dengan `title`/`external_id` sama digabung.
  Kolom: `external_id,title,description,preconditions,expected_result,priority,type,automation_status,content_mode,tags,step_action,step_expected`
  (tag dipisah `|`). Import bersifat semua-atau-tidak-sama-sekali; error 422 berisi nomor baris.

### M4: Test run (terimplementasi)
```
GET|POST         /projects/{project}/runs         (q, status[]; progress per run)
GET|PATCH|DELETE /runs/{run}                      (name, description, status, due_date, tag_ids)
GET              /runs/{run}/progress             ({total, executed, pass_rate, counts})
GET              /runs/{run}/export?format=csv|json|junit
GET|PUT          /runs/{run}/cases                (GET: status[], assignee_id (0 = kosong), folder_id, priority[], tag_ids[], q, per_page≤5000;
                                                   PUT: case_ids = isi lengkap run, hasil lama dipertahankan)
PATCH            /runs/{run}/cases/assignee       (bulk, Manager+)
POST             /runs/{run}/results              (bulk status untuk run_case_ids)
GET              /run-cases/{runCase}             (test case lengkap + riwayat hasil + lampiran)
GET|POST         /run-cases/{runCase}/results     (status, duration_seconds, note)
POST             /run-cases/{runCase}/attachments
GET|POST         /run-cases/{runCase}/comments
GET              /cases/{case}/history            (hasil test case di semua run, maks 100)
GET              /projects/{project}/dashboard    (agregat case per type/priority/automation, run aktif & terbaru, aktivitas 14 hari)
```
Catatan implementasi:
- Status run: `new, in_progress, under_review, rejected, done, closed`; `started_at` terisi otomatis
  saat hasil pertama dicatat, `completed_at` saat status `done`/`closed`.
- Status run case: `untested, passed, failed, blocked, retest, skipped`. Setiap pencatatan membuat
  baris `test_run_results` baru (riwayat tidak ditimpa); status di run case = hasil terakhir.
- Lampiran GET dibaca dari `GET /run-cases/{runCase}` (field `attachments`).
- Mapping JUnit: failed → `<failure>`, blocked → `<error>`, untested/retest/skipped → `<skipped>`.
- Frontend: perubahan isi run (include/exclude) dan field run disimpan dengan tombol Simpan;
  status dan assignee langsung tersimpan per klik.

### M5: Bug (terimplementasi)
```
GET|POST         /projects/{project}/bugs         (GET: q (judul/isi FTS, atau `12`/`#12`), severity[], status[] (`active` =
                                                   open+in_progress+reopened), priority[], assignee_id (0 = kosong), reporter_id,
                                                   folder_id, test_case_id, is_public, sort (number|created_at|updated_at|
                                                   severity|priority|status, awalan `-` = menurun), per_page≤100)
GET|PATCH|DELETE /bugs/{bug}
GET|POST         /bugs/{bug}/attachments
GET|POST         /bugs/{bug}/comments             (komentar internal)
GET              /run-cases/{runCase}/bugs        (bug yang dibuat dari run case)
GET              /run-cases/{runCase}/bugs/draft  (isian awal, belum disimpan)
POST             /run-cases/{runCase}/bugs        (auto-fill dari hasil Failed; copy_attachments default true)
POST             /session-entries/{entry}/bug     (menyusul di M9)
```
Catatan implementasi:
- `number` urut per project dan tidak dipakai ulang setelah bug dihapus (baris project dikunci saat
  alokasi nomor). Halaman publik (M7) memakai nomor ini.
- Priority bug memakai enum prioritas test case (`critical, high, medium, low`).
- `resolved_at` terisi saat status `resolved`/`closed`, `closed_at` saat `closed`; status lain mengosongkan
  keduanya (dipakai laporan "waktu rata-rata sampai resolved" di M10).
- Auto-fill dari run case: judul & deskripsi dari test case, langkah reproduksi = precondition + daftar
  langkah, expected dari langkah/expected result case, actual result dari catatan hasil Failed terakhir,
  severity dari prioritas case (critical→critical, high/medium→major, low→minor), environment dari parameter
  run case, modul = folder case. Lampiran bukti run case disalin (file baru, bukan dipindah).
- Hak akses: buat/ubah = Reporter+; mengubah `is_public`/`public_summary` = Manager+; hapus = pelapor
  (Reporter+) atau Manager+. `public_summary` berupa teks biasa.
- `search_vector` (tsvector + GIN) sudah dibuat sekarang; pencarian lintas entitas menyusul di M11.
- Dashboard project menambah `bugs` (total, aktif, per status, aktif per severity); run case menambah
  `bugs_count`.
- Frontend: form bug disimpan dengan tombol Simpan dan hanya mengirim field yang berubah.
### M6: Jira (terimplementasi)
```
GET|PUT          /projects/{project}/integrations/jira          (Manager+; api_token tidak pernah dikembalikan)
POST             /projects/{project}/integrations/jira/test     (Manager+; isian form menimpa pengaturan tersimpan)
GET              /projects/{project}/integrations/jira/issues?q= (Reporter+; autocomplete key/teks)
POST             /bugs/{bug}/jira                 (Reporter+; mode: create|comment, issue_key, include_attachments) → 202
GET              /bugs/{bug}/external-links       (meta.tracker.enabled untuk tombol kirim)
POST             /external-links/{link}/retry     (Reporter+; hanya yang gagal)
DELETE           /external-links/{link}           (Manager+; lepas tautan, issue Jira tidak dihapus)
POST             /webhooks/jira/{connection}      (tanpa auth Sanctum, verifikasi secret)
```
Catatan implementasi:
- Adapter: `App\Contracts\IssueTracker\IssueTrackerProvider` → `JiraProvider` (REST API v3, Basic auth
  email + API token), dipilih oleh `IssueTrackerManager` berdasarkan `provider`. Domain (`IssueTrackerService`,
  `external_issue_links`) tidak bergantung pada Jira; tracker lain cukup menambah enum `IssueTrackerType` dan
  implementasi provider.
- `api_token` dan `webhook_secret` memakai cast `encrypted`, disembunyikan dari JSON dan audit log.
  `base_url` wajib https dan host-nya dibatasi `TELISIK_JIRA_ALLOWED_HOSTS` (default `*.atlassian.net,*.jira.com`)
  untuk mencegah SSRF.
- Isi issue/komentar: ADF (`Adf::fromHtml` mengubah HTML rich text: paragraf, heading, list, quote, code,
  tabel, link) + tautan balik `FRONTEND_URL/{APP_LOCALE}/projects/{p}/bugs/{id}` + ringkasan severity,
  prioritas, status, environment, modul, test case, test run. Mode create memakai `severity_priority_map` dan
  label `telisik`; bila Jira menolak field `priority`/`labels` (tidak ada di layar create) issue dikirim ulang
  tanpa field tersebut.
- Pengiriman lewat job `SyncExternalIssueLink` (unik per tautan, 5 percobaan, backoff 30s/2m/10m/30m).
  Gangguan sementara (koneksi, 429, 5xx) dicoba ulang; error lain langsung `failed` dengan pesan di UI.
  Progres disimpan di `meta` (comment_id, uploaded_attachment_ids) sehingga retry tidak menduplikasi
  issue, komentar, atau lampiran. Satu bug hanya punya satu issue mode create; mode comment ke issue yang sama
  memakai tautan yang sama (komentar baru).
- Sinkron status: webhook (`X-Hub-Signature: sha256=HMAC(body)` dari fitur Secret webhook Jira, atau
  `?secret=`) dan polling terjadwal `PollIssueTrackers` setiap `TELISIK_TRACKER_POLL_MINUTES` (default 10,
  `POST issue/bulkfetch`, perintah manual `php artisan telisik:trackers-poll`). Status bug lokal hanya diubah
  untuk issue mode create dan bila status Jira ada di `status_map` (tanpa beda huruf besar/kecil); mode
  comment hanya menampilkan status issue. Error polling tersimpan di `last_error` koneksi.
- Tambahan skema: `external_issue_links.project_id` (otorisasi), `include_attachments`, `meta jsonb`,
  `created_by`; `issue_tracker_connections.last_error_at`. `status_map` disimpan sebagai daftar
  `[{external, status}]`.
- Frontend: kartu "Integrasi Jira Cloud" di Pengaturan project (Manager), dengan Test koneksi yang
  menampilkan issue type, status, dan prioritas Jira sebagai saran. Panel "Jira" di detail bug menyediakan
  dialog kirim (buat issue / komentar dengan autocomplete), status sinkron (dimuat ulang tiap 3 detik selama
  pending), coba ulang, dan lepas tautan.
### M7: Publik (tanpa login, rate limit dan cache) (terimplementasi)
```
GET /public/projects/{slug}                  (nama, deskripsi, noindex, statistik bug publik)
GET /public/projects/{slug}/bugs             (?q, ?severity[], ?status[] (+ `active`), ?sort, ?page, ?per_page≤50)
GET /public/projects/{slug}/bugs/{number}
```
Field yang aman: number, title, public_summary, severity, status, environment, created_at,
updated_at, resolved_at. Field reporter, assignee, email, lampiran, komentar, dan link Jira tidak pernah
dikirim.

Catatan implementasi:
- Hanya project dengan `public_bugs_enabled` (dan tidak terhapus) serta bug `is_public`; lainnya 404.
  `PublicBugResource` terpisah dari `BugResource` sehingga field internal tidak bisa ikut terkirim.
- Pencarian hanya pada judul, ringkasan publik, dan nomor (`12`/`#12`). Deskripsi internal sengaja tidak
  dicari agar isinya tidak bisa ditebak dari hasil pencarian.
- Sort: `-created_at` (default), `-updated_at`, `severity` (paling parah dulu), `number`/`-number`.
- Rate limit `throttle:public` 60 request/menit per IP. Respons di-cache 5 menit per project (`PublicBugCache`)
  dengan versi yang naik setiap kali bug atau project disimpan/dihapus, jadi perubahan langsung terlihat.
  Header `Cache-Control: public, max-age=60` dan `X-Robots-Tag: noindex` (API tidak untuk diindeks).
- Frontend: route group `(public)` dengan layout sendiri (tanpa menu aplikasi/akun) di
  `/{locale}/public/{slug}/bugs` dan `/bugs/{number}`. Halaman dirender di server (SEO) dengan revalidate
  60 detik, sehingga perubahan bisa butuh hingga ±1 menit untuk muncul. `robots` mengikuti
  `public_bugs_noindex` (default noindex). Halaman aplikasi dipindah ke route group `(app)` tanpa mengubah URL.
- Pengaturan: kartu "Halaman bug publik" di Pengaturan project (Manager) berisi toggle aktif, toggle noindex,
  dan URL halaman.

### M9: Exploratory session
```
GET|POST         /projects/{project}/sessions
GET|PATCH|DELETE /sessions/{session}
POST             /sessions/{session}/start | /pause | /complete
PUT              /sessions/{session}/testers
GET|POST         /sessions/{session}/entries      (?since= untuk polling)
PATCH|DELETE     /session-entries/{entry}
POST             /session-entries/{entry}/test-case
POST             /session-entries/{entry}/attachments
GET              /session-entries/{entry}/bugs/draft
POST             /session-entries/{entry}/bugs   (copy_attachments, semua field opsional)
GET              /sessions/{session}/summary
```
### M10: Laporan
```
Filter bersama: ?period=7d|30d|90d|365d|all|custom&from&to&interval=day|week&run_ids[]&tag_ids[]&tz=
GET              /projects/{project}/reports/execution
GET              /projects/{project}/reports/testers
GET              /projects/{project}/reports/bugs
GET              /projects/{project}/reports/dataset?metric=   (pratinjau pembuat laporan)
GET              /runs/{run}/forecast?tz=
GET|POST         /projects/{project}/saved-reports
GET|PATCH|DELETE /saved-reports/{report}
GET              /saved-reports/{report}/run?tz=
GET              /saved-reports/{report}/export?format=csv|pdf&locale=id|en&tz=
```
### M11: Berparameter, pencarian, JUnit
```
GET|PUT          /cases/{case}/dataset
GET              /search?q&types=case,bug,session,result&project=   (+ filter)
GET              /search/suggest?q
GET|POST         /projects/{project}/api-tokens   DELETE /projects/{project}/api-tokens/{token}
POST             /automation/junit                (Bearer token project; ?run_name|run_id)
GET              /projects/{project}/automation-imports
```
### M12: Script export dan AI
```
GET              /script-export/frameworks
POST             /cases/{case}/script-export      (framework → teks)
POST             /folders/{folder}/script-export  (zip)
GET|PUT          /ai/settings  ·  /projects/{project}/ai/settings
POST             /projects/{project}/ai/generate-cases   (source: jira|text|document)
POST             /ai/auto-tag                     (case|run|session)
POST             /ai/refine-script
GET              /ai/requests/{aiRequest}         (polling status dan draft)
POST             /ai/requests/{aiRequest}/accept  (simpan draft terpilih)
GET              /projects/{project}/ai/usage
```

---

## Catatan repo dari M0

- `.github/workflows/ci.yml` berjalan setiap push ke main dan menjalankan `npm ci` di `backend/`. CI ini
  **akan gagal** sampai diganti di M1, sesuai aturan spec "hapus setelah penggantinya dibuat".
- Konfigurasi root (`package.json`, `vitest.config.ts`, `eslint.config.mjs`, `playwright.*.config.ts`,
  `e2e/`) masih merujuk ke backend Node. Semuanya dibereskan di M1 (tooling) dan M8 (e2e).
- `CONTRIBUTING.md` masih milik UnitTCMS dan mengarahkan PR ke repo asli. Usulan: ditulis ulang di M1.
- Skeleton Laravel membawa `backend/AGENTS.md` dan `backend/CLAUDE.md` (panduan Laravel Boost), dibiarkan
  apa adanya.
