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
- [x] Request timing middleware (`meta` in responses)
- [x] One config (`config/`)
- [x] JWT service (access and refresh)
- [x] Email service and welcome template
- [x] Platform schema: 13 tables plus `auth_tokens` (`prisma/platform/schema/`), one migration
- [x] Platform seed: first Super Admin, safe to re-run, plus a reset for dev (`npm run platform:seed`, `platform:seed:reset`)
- [x] Secrets: AES-256-GCM encrypt/decrypt (`utils/secret.ts`), password hash (`utils/password.ts`)
- [x] DB service: `dbService.platform()`, `dbService.tenantUrl(tenantId)`
- [x] Rule book (`CLAUDE.md`)

Loose ends to tidy before moving on:
- [ ] Remove unused imports in `app/api/health/route.ts` (3 ESLint warnings)
- [ ] Rule 8: make `app/page.tsx` and `app/layout.tsx` arrow functions with the default export at the bottom
- [ ] Install `@types/nodemailer` if the type-check asks for it (`npm i -D @types/nodemailer`)
- [ ] Install `tsx` (`npm i -D tsx`), needed by the seed scripts

---

## Phase 1: Platform side (Super Admin)

### 1. Shared API plumbing
**Needs:** nothing
- [ ] API handler wrapper: reads the request, validates input, turns thrown errors into the standard response (a 500 never shows details)
- [ ] Validation pattern in `lib/<feature>/validation.ts` (one example feature to copy)
- [ ] Audit writer: one function that writes `platform_audit_log` (actor, tenant, action, entity, before/after, ip). No secrets inside.
- [ ] Request ID on every request (for logs)
- [ ] Security headers

### 2. Super Admin sign-in
**Needs:** 1
- [ ] Verify-password helper that matches `hashPassword` (`scrypt$N$salt$hash`)
- [ ] Auth service: sign in, sign out, current user, refresh
  - [ ] Create access and refresh token, store only SHA-256 hashes in `auth_tokens`
  - [ ] Cookie carries the access token only
  - [ ] Revoke on sign-out, on password change, and when `session_version` changes
  - [ ] Lockout after repeated failures (`failed_attempts`, `locked_until`)
  - [ ] Write `auth_events` (sign in, failed sign in, sign out, locked, password changed)
  - [ ] Forced password change when `must_change_password` is true
- [ ] APIs in `app/api/platform/auth/` (login, logout, me, change password)
- [ ] Guard in `proxy.ts` for the Super Admin pages and APIs
- [ ] Super Admin login page (wireframes A1, A2)
- [ ] Platform shell: menu, header, sign-out (wireframe group H)

### 3. Modules and actions seed
**Needs:** seed runner (done)
- [ ] `modules.seed.ts`: 21 rows. Core (13): dashboard, academic_setup, roles_permissions, user_management, student, teacher, attendance, timetable, exam, fee, leave, notice, report. Optional (8): front_office, transport, hostel, library, inventory, hr, payroll, communication
- [ ] `module-actions.seed.ts`: the actions of each module (student: create, read, update, delete, promote, import; teacher also assign class and assign subject; and so on)
- [ ] Add both to `prisma/platform/seed/index.ts`, in order

### 4. Institutions list and wizard step 1
**Needs:** 1, 2, 3
- [ ] Tenants feature (`lib/tenants/`): list, create draft, edit, status change, archive
- [ ] Slug rules: lowercase, URL-safe, 3 to 40 characters, not reserved (`super-admin`, `api`, `login`, `tenant`, ...), cannot change after creation
- [ ] Database URL step: encrypt and store in `tenant_databases`, health check, replace URL (never return it)
- [ ] Connection test function (used by the wizard and the daily job)
- [ ] APIs in `app/api/platform/tenants/`
- [ ] Screens: dashboard, institutions list, empty state, wizard step 1 (wireframes B1 to B5)
- [ ] Every change writes an audit row

### 5. File storage service
**Needs:** 2
- [ ] Storage service on R2 (S3 SDK is installed): upload, signed download, delete
- [ ] Keys prefixed by tenant (`tenants/{id}/...`)
- [ ] `stored_files` rows written on upload; type and size limits
- [ ] Logo upload in wizard step 1

### 6. Wizard step 2: subscription and modules
**Needs:** 3, 4
- [ ] Subscription create (trial or paid period) and `tenant_modules` rows
- [ ] Per-module "shorter end date" (`valid_until_override`)
- [ ] Every module change bumps `tenants.modules_version` and writes an audit row
- [ ] Wizard step 3: review (connection and modules check)
- [ ] "Save draft" and `wizard_step` handling

### 7. Payments
**Needs:** 5, 6
- [ ] `applyPayment`: one function that sets `subscriptions.valid_until` to the latest verified `period_to` and the status to active
- [ ] Record payment (pending or verified), verify, void with a reason (voiding recomputes validity)
- [ ] Proof upload linked to `payment_entries.proof_file_id`
- [ ] Rules: `period_to > period_from`, unique reference number among non-void payments, safe to repeat for gateway webhooks
- [ ] Receipt email template (one template per mail, in `lib/services/email/templates/`)
- [ ] Screens: record payment, payments list, subscription tab (wireframes C4, C9, F1)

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
- [ ] Tables (Database Design §5): `users`, `roles`, `role_module_access`, `user_roles`, `rbac_versions`, `tenant_settings`, `auth_events`, `invite_tokens`, `guardians`, `student_guardians`, `students`, `student_enrollments`, academic setup tables, `number_sequences`, `stored_files`, audit log
- [ ] `tenant_id` on every table; unique keys scoped by tenant
- [ ] npm scripts: `tenant:generate`, `tenant:migration:*`
- [ ] Tenant migration run against one URL (`--db <url>`), used by activation and releases
- [ ] `dbService.tenant(tenantId)`: builds the client from the decrypted URL
  - [ ] One client per tenant, kept and reused
  - [ ] Close idle clients; cap how many stay open
  - [ ] `TENANT_DB_UNAVAILABLE` when the database cannot be reached

### 11. Activation
**Needs:** 4, 6, 10 (and 8 for default forms)
- [ ] Status flow: draft → provisioning → active, back to draft with `status_reason` on failure
- [ ] Steps are safe to repeat: create tables on the new database, set `migration_version`, default roles, settings, number sequences, rbac version
- [ ] Copy default forms for the enabled modules (after step 8)
- [ ] Write the audit row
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
- [ ] Tenant sign-in: password, lockout, `auth_events` in the tenant database, forced password change on first login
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
- [ ] Platform admins screen (D4), Permission catalog screen (D2), Audit log screen (F4)
- [ ] Retention for usage snapshots (90 days daily, then monthly)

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
6. **Retention** of data after a long expiry or cancellation.

## Not tested yet

- Seed, reset and the db service have only run on a local database with the first migration; nothing runs in CI.
- The tenant side does not exist yet, so `dbService.tenantUrl` has not been exercised with a real row.
