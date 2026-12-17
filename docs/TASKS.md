# Unified-Campus: Task Plan

Build order with dependencies. A task can start only when everything in its **Needs** column is done.
Sources: Database Design (build order §11, flows §8-9, screen map §10), Project Overview & Build Plan (§13), RBAC PRD.
Rules for every task: see `CLAUDE.md`. Mark a task done only after `npx tsc --noEmit` and `npx eslint <files>` pass.

Legend: `[x]` done, `[ ]` to do, `[~]` partly done.

---

## 0. Foundation (done)

- [x] Fallback pages: 404, error, forbidden, loading (`app/`, `components/shared/status-page.tsx`)
- [x] Logger service
- [x] Redis service (every key expires)
- [x] Rate limit (sliding window, Redis with memory fallback) in `proxy.ts`
- [x] Response service (one response format, default messages and status codes)
- [x] Request timing middleware (`meta` in responses, plus `requestId`)
- [x] Security middleware (`middlewares/security-headers/`): security headers, request id, URL/body size/content-type limits, valid JSON body, Idempotency-Key format check, attack-text logging (log only) on URL and body. Each API checks its own fields.
- [x] Rate-limit config moved into its middleware (`middlewares/rate-limit/config.ts`)
- [x] One config (`config/`) for shared settings; settings used by one middleware live in that middleware's folder
- [x] JWT service (access and refresh)
- [x] Email service and welcome template
- [~] Platform schema: 13 tables (`prisma/platform/schema/`), one migration. `audit_logs` has a new `message` column that is not generated or migrated yet (see "Before you start")
- [x] Platform seed: first Super Admin, safe to re-run, plus a reset for dev (`npm run platform:seed`, `platform:seed:reset`)
- [x] Secrets: AES-256-GCM encrypt/decrypt (`utils/secret.ts`), password hash (`utils/password.ts`)
- [x] DB service: `dbService.platform()`, `dbService.tenantUrl(tenantId)`
- [x] Rule book (`CLAUDE.md`)

### Before you start (you run these; they are not code tasks)
- [ ] Run `npm run platform:generate`, then reset the Postgres volume and make one migration (`docker compose rm -sf pgadmin postgres`, `docker volume rm unified-campus_pgdata`, `docker compose up -d`, delete `prisma/platform/migration`, then `platform:generate`, `platform:migration:add`, `platform:migration:deploy`). Until then `tsc` reports `message` missing in the audit service. To keep data, skip the reset and run only generate, add, deploy.
- [ ] `npm run platform:seed` to create the Super Admin again (`SUPER_ADMIN`, `SUPER_ADMIN_PASSWORD` in `.env`). Then ask for a re-test of the audit `list()` (written, not yet run against the new column).

Loose ends to tidy (small, can be done alongside task 2):
- [ ] Rule 8: `app/page.tsx` and `app/layout.tsx` as arrow functions with the default export at the bottom (also `theme-toggle`, `theme-provider`)
- [ ] Add a `.env.example` listing every variable the project reads (no real values), so a new machine can start
- [ ] `/api/health` shows `redis` and mail state to anyone: decide if that stays public

(Done: `tsx` and `@types/nodemailer` are installed; health route cleaned; the test `health/check` route was removed.)

---

## Phase 1: Platform side (Super Admin)

### 1. Shared API plumbing (mostly done)
**Needs:** nothing
- [x] Request ID, security headers, request guard, Idempotency-Key format (security middleware)
- [x] Routes return `response.ok / created / error`; each API validates its own input in `lib/<feature>/validation.ts` (the first real feature, task 2, is the example to copy)
- [x] Idempotency replay: `idempotencyService.run(request, scope, handler)` (`lib/services/idempotency/`). First response is saved in `idempotency_keys`; a repeat gets it back (header `Idempotent-Replayed: true`); same key with a different request gives 409; only a successful JSON response is saved; an error response or a throw frees the key. Wrap the handler of each create API with it (first use: task 4).
- [x] Unexpected errors: in a `catch`, `return response.unexpected(err, "<feature>.<action>")` logs the real error with the request id and answers the standard 500. Used in the route's `catch`; `lib/` logic never builds a response.
- [x] Audit service (`lib/services/audit/`): `auditService.record({ action, actorId, tenantId, entity, entityId, before, after, request })` writes ONE table, `audit_logs`, for every module (changes, sign-ins, failures). Secrets are hidden by field name; an update stores only the changed fields. The readable sentence is built once at write time and stored in `message` (`{actor}` becomes "You", the name, or "A user" when read). `auditService.list({ tenantId, module, page, viewerId, ... })` reads filtered, paginated rows. Wording per action: `lib/services/audit/messages.ts`.

### 2. Super Admin sign-in
**Needs:** 1
- [x] Verify-password helper that matches `hashPassword` (`scrypt$N$salt$hash`)
- [x] Auth service: sign in, sign out, current user, refresh
  - [x] Create access and refresh token, store only SHA-256 hashes in `auth_tokens`
  - [x] Cookie carries the access token only
  - [x] Revoke on sign-out, on password change, and when `session_version` changes
  - [x] Lockout after repeated failures (`failed_attempts`, `locked_until`)
  - [x] Write `audit_logs` rows with `auditService.record` (`auth.sign_in`, `auth.failed_sign_in`, `auth.sign_out`, `auth.locked`, `auth.password_reset`)
  - [x] Forced password change when `must_change_password` is true
- [x] Cookie rules: `HttpOnly`, `Secure`, `SameSite`, and an Origin check on every write request (cookie sign-in needs protection against cross-site requests). Put the check in the security middleware.
- [x] Rate limits for the auth APIs (`middlewares/rate-limit/config.ts`, for example 10 per minute on login)
- [x] APIs in `app/api/platform/auth/` (login, OTP request and verify, forgot and reset password, refresh, logout, me). Password changes only through the emailed reset link
- [x] Guard in `proxy.ts` for the Super Admin pages and APIs
- [ ] Super Admin pages: login (password or emailed code), forgot password, reset password (wireframes A1, A2); a signed-in user with `mustChangePassword` is sent to the reset flow
- [ ] Platform shell: menu, header, sign-out (wireframe group H)

### 3. Modules and actions seed (done)
**Needs:** seed runner (done). Can run in parallel with task 2.
- [x] `modules.seed.ts`: 21 rows. Core (13): dashboard, academic_setup, roles_permissions, user_management, student, teacher, attendance, timetable, exam, fee, leave, notice, report. Optional (8): front_office, transport, hostel, library, inventory, hr, payroll, communication
- [x] `module-actions.seed.ts`: 98 actions for the 13 core modules and Front Office (PRD 5.6 catalog and the Tenant Admin matrix). Each module ends with a `settings` action (what the Full control level adds). The other 7 optional modules have no actions yet: add them with the module.
- [x] Both listed in `prisma/platform/seed/index.ts`, in order. Each seed adds missing rows, fixes changed ones and retires (`is_active = false`) rows that left the list; rows are never deleted.
- Note: which level (Viewer, Editor, Manager, Full control) holds which action is not stored in `module_actions`; the permission engine decides it (task 13).

### 4. Institutions list and wizard step 1
**Needs:** 1, 2, 3
- [ ] Tenants feature (`lib/tenants/`): list (done), create draft, edit, status change, archive
- [x] Slug rules: lowercase, URL-safe, 3 to 40 characters, not reserved (`super-admin`, `api`, `login`, `tenant`, ...), cannot change after creation
- [x] Database URL step: encrypt and store in `tenant_databases`, health check, replace URL (never return it)
- [x] Connection test function (`dbService.testConnection`, used by the wizard and later the daily job)
- [~] APIs in `app/api/platform/tenants/`: list, summary, create draft, get, edit (draft and live), slug check, test connection, modules (get, save), activate, overview, archive (DELETE) and status change (suspend, resume: `POST .../status`) done.
- [~] Screens: institutions list (B2) with row actions (view, edit, delete), wizard steps 1 to 3 (B4), detail overview (B5) with breadcrumb, Dashboard (B1) and payment badge done. Detail tabs Modules (the shared `ModulesStep` in editing mode) and Database (health and a link to the database page) done, shown for active and suspended institutions. Forms and Tenant Admins tabs pending.
- [x] Every change writes an audit row with `auditService.record`: `tenant.created`, `tenant.updated`, `tenant.modules_updated`, `tenant.activated`, `tenant.archived` (suspend and resume will add theirs)
- [x] Create API wrapped with `idempotencyService.run`; every route answers unexpected errors with `response.unexpected`

### 5. File storage service
**Needs:** 2
- [x] Storage service on R2 (`lib/services/storage/`): upload, signed download, delete
- [x] Keys prefixed by tenant slug (`<slug>/<purpose>/<uuid>.<ext>`)
- [x] `stored_files` rows written on upload; type and size limits (`utils/file.ts`)
- [x] Logo upload in wizard step 1 (sent with tenant create/update, no separate upload API)

### 6. Wizard step 2: subscription and modules
**Needs:** 3, 4
- [x] Subscription create (trial or paid period) and `tenant_modules` rows
- [x] Per-module "shorter end date" (`valid_until_override`)
- [x] Every module change bumps `tenants.modules_version` and writes an audit row
- [x] Wizard step 3: review (connection and modules check). "Activate" and "Start trial" work (task 11)
- [x] "Save draft" and `wizard_step` handling (step 2 moves the draft to step 3)

### 7. Payments

- [x] `applyPayment`: one function that sets `subscriptions.valid_until` to the latest verified `period_to` and the status to active (`lib/payments/`)
- [x] Record payment (pending or verified at once), verify, void with a reason (voiding recomputes validity)
- [x] Proof upload linked to `payment_entries.proof_file_id` (sent with the payment as multipart)
- [x] Rules: `period_to > period_from`, unique reference number among non-void payments, safe to repeat (idempotency key on record)
- [ ] Safe to repeat for gateway webhooks (the table has `provider` and `provider_ref`; no gateway yet)
- [ ] Receipt email template (one template per mail, in `lib/services/email/templates/`)
- [x] Screens: record payment, payments list, subscription tab on the detail page (C4, C9, F1 partly: no platform-wide payments list yet)
- [x] Payment badge (Paid, Pending, Unpaid) on the institutions list (the "record first payment" section is the wizard Payment step)

### 8. Forms (platform side)
**Needs:** 3, and the tenant schema (step 9) for use
- [ ] Add the tables: `form_templates`, `forms`, `form_versions`, `form_fields` (not in the schema yet)
- [ ] Publish creates a new version and rewrites `form_fields`; old versions never change
- [ ] Cache with Redis (every key expires, cleared on publish)
- [ ] Default-form seed per module
- [ ] Screens: form builder list, editor, preview (wireframes E1 to E4; the builder is provisional)

### 9. Email settings
**Needs:** 7
- [ ] Add the tables: `email_templates`, `email_log`
- [ ] Log every mail sent, with status and retry
- [ ] Email settings screen (F3)

---

## Phase 2: Institution (tenant) side

### 10. Tenant schema
**Needs:** 4
- [ ] `prisma/tenant/schema/`: one file per table plus `enum.prisma`, first line `// use prisma-8`
- [ ] Tables (Database Design §5): `users`, `roles`, `role_module_access`, `user_roles`, `rbac_versions`, `tenant_settings`, `audit_logs` (same shape as the platform one), `invite_tokens`, `guardians`, `student_guardians`, `students`, `student_enrollments`, academic setup tables, `number_sequences`, `stored_files`
- [ ] `tenant_id` on every table; unique keys scoped by tenant
- [ ] npm scripts: `tenant:generate`, `tenant:migration:*`
- [ ] Tenant migration run against one URL (`--db <url>`), used by activation and releases
- [ ] `dbService.tenant(tenantId)`: builds the client from the decrypted URL. Then let `auditService` write to a tenant database too (today `AuditDb` is typed as the platform db).
  - [ ] One client per tenant, kept and reused
  - [ ] Close idle clients; cap how many stay open
  - [ ] `TENANT_DB_UNAVAILABLE` when the database cannot be reached

### 11. Activation
**Needs:** 4, 6, 10 (and 8 for default forms)
- [x] Status flow: draft → provisioning → active, back to draft with `status_reason` on failure (`activateTenant`; creating the tables waits for task 10)
- [ ] Steps are safe to repeat: create tables on the new database, set `migration_version`, default roles, settings, number sequences, rbac version
- [ ] Copy default forms for the enabled modules (after step 8)
- [x] Write the audit row
- [ ] "Setting up" and "Activation failed" screen states (not in the wireframes yet)

### 12. Tenant Admin creation
**Needs:** 11
- [ ] Only on an active institution; creates the `users` row (`is_tenant_admin`, status invited, hashed invite token) in the tenant database
- [ ] Invite email
- [ ] At least one active Tenant Admin must remain (checked in the same transaction)
- [ ] Tenant Admins tab reads live; shows "unavailable" if the database is down

### 13. Tenant sign-in, session and the request gates
**Needs:** 10, 11, 12
- [ ] Tenant resolve from the URL slug (404 or "school unavailable" for missing, suspended or archived)
- [ ] Tenant sign-in: password, lockout, sign-in rows in the tenant database `audit_logs` (same shape as the platform one), forced password change on first login
- [ ] Session with realm, `tenantId`, `userId`, role ids and `session_version`
- [ ] The five gates on every request, in order: session matches slug, tenant active (`TENANT_SUSPENDED`), subscription valid (`SUBSCRIPTION_EXPIRED`), module on and in date (`MODULE_EXPIRED`), role allows (`PERMISSION_DENIED`)
- [ ] Permission engine `can(user, action, record)`: levels (Viewer, Editor, Manager, Full control), scopes (own, linked, assigned, team, all), combined roles, no deny rules
- [ ] Rules against privilege escalation (grant only at or below your own level and role)
- [ ] Redis cache of permissions, cleared when `rbac_versions` changes
- [ ] Messages for blocked users (Tenant Admin sees the subscription message; others see "service unavailable")

### 14. Roles and users
**Needs:** 13
- [ ] Role templates (Principal, Teacher, Accountant, Student, Parent) copied into each new school
- [ ] Roles and Permissions screen: create role, pick level, tick actions per module, place in hierarchy
- [ ] User Management: create users, assign roles, activate or deactivate, reset password
- [ ] Every role or assignment change is audited

---

## Phase 3: Daily jobs and platform extras
**Needs:** 7, 11
- [ ] Hosting decision for jobs (CI or worker, not a serverless function)
- [ ] Subscription status job (active → expired by date)
- [ ] Renewal reminder emails
- [ ] Usage snapshots (`tenant_usage_snapshots`), "Measure now" and "Measure all"
- [ ] Database health and `migration_version` check; "behind latest" on the Databases screen
- [ ] Release job: run tenant migrations on every active institution, a few at a time, retry failures
- [x] Permission catalog screen (D2): `GET /api/platform/permission-catalog` and `/platform/permissions` (levels are defined in `lib/permissions`)
- [x] Database configuration screens (list, institution database page, measure, replace URL). Pending: migration version and student/staff counts (need the institution's tables), daily measuring job (Phase 3), "move data" tool
- [x] Module management screen (C1): institution picker + shared modules form
- [x] Platform admins screen (D3): list, add with invite email, disable/enable, reset password, resend invite, last-active-admin rule, audited
- [x] Audit log screen (F4)
- [ ] Retention for usage snapshots (90 days daily, then monthly)
- [ ] Delete expired `idempotency_keys` rows (after `expires_at`)

---

## Phase 4: Campus modules (Build Plan phases 1 to 3)
**Needs:** 13, 14, and forms (step 8)

Order matters: each module reuses the same pattern (feature folder, validation, API, screens, permission check).

1. [ ] Academic setup (years, classes, sections, subjects)
2. [ ] Students: dynamic admission form, guardians (many-to-many, shared by phone or email), enrollment, admission numbers, parent accounts, bulk import
3. [ ] Teachers: dynamic form, assign subjects and classes, class teacher
4. [ ] Attendance
5. [ ] Timetable (conflict checks)
6. [ ] Fees (structure, collection, partial payments, receipts, reports)
7. [ ] Exams (schedule, marks, grades, report cards)
8. [ ] Leave
9. [ ] Notices
10. [ ] Dashboard, Reports (filters, export to Excel and PDF)
11. [ ] User portal: role-based menus and dashboards for teacher, student, parent, staff

Later (Build Plan phase 4): support tickets, announcements, optional modules (front office, transport, hostel, library, inventory, HR, payroll, communication), moving a tenant to its own database, payment gateway.

---

## Decisions needed

1. **Forms and email tables.** The Database Design has them in the platform database (6 tables). They are not in the schema yet. Needed before tasks 8, 9 and the default-forms part of 11.
2. **Route names.** Docs use `/super-admin/...` and `/tenant/[tenant]/admin` and `/portal`; the project uses `app/platform/` and `app/tenant/[tenantId]`. Decide before task 2 (the proxy guard depends on it).
3. **Job hosting.** Needed before task 11 and Phase 3.
4. **Payment rules.** Must the person who verifies differ from the person who recorded? Grace period length?
5. **Student login** on or off by default; **field-level permissions** needed before launch?
6. **Retention** of data after a long expiry or cancellation, and of `audit_logs` and `idempotency_keys` (the daily job in Phase 3 removes expired idempotency rows; audit rows are never deleted).
7. **Automated tests.** There is no test runner yet. Decide (Vitest is the usual choice) before task 2, since sign-in and the permission engine need tests.
8. **Deploy target.** Where the app, Postgres and Redis will run (affects job hosting, the client IP header the rate limit trusts, and HTTPS/HSTS).

## Not tested yet

- Seed, reset and the db service have only run on a local database with the first migration; nothing runs in CI.
- Security middleware and rate limit were checked by hand against the dev server (health API only). No POST route exists yet, so the JSON-body checks were only seen on a 405 path, and the idempotency rule "only a successful JSON response is saved" and a dynamic `[id]` route have not been run.
- Audit `list()` and the stored `message` were written after the last test run and need the new column first.
- The tenant side does not exist yet, so `dbService.tenantUrl` has not been exercised with a real row.
