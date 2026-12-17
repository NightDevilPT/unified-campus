# Unified-Campus: Project Memory

Notes for anyone (or any AI assistant) picking this project up. Rules for code are in [CLAUDE.md](../CLAUDE.md), task order in [docs/TASKS.md](../docs/TASKS.md). Keep this file current: update it at the end of every module.

## Current focus

The **Super Admin portal only**. The tenant schema and tenant portal (tasks 10 to 14 in `docs/TASKS.md`) wait until the Super Admin side is done.

## Status (updated 2026-12-15)

**Built**
- Sign-in, OTP, forgot and reset password, session renewal
- Institutions: list with Payment badge, setup wizard (Details > Modules > Payment > Review), detail page, edit, archive, suspend and resume
- Payments: record, edit, verify, void; `applyPayment` links verified payments to access; platform page `/platform/payments` and payment page `/platform/payments/[paymentId]`
- Permission catalog
- Audit log page `/platform/audit-log`
- Payment dates: a new payment continues the day after the running paid access (`accessUntil` of `RecordPaymentDialog`), else starts today; the user can change it. Existing payments are never marked expired (access = latest verified `period_to`)
- Dates in forms and filters use `components/shared/date-picker.tsx` (value "YYYY-MM-DD"); never `<Input type="date">`
- Dates of a live institution with a verified payment are locked in Module management (server refuses changes); extend access by recording a payment
- Database configuration `/platform/databases` (+ `[id]`): measure (saves snapshots), health, replace URL with a Confirm warning (data is not moved); a database cannot be shared by two institutions
- Module management `/platform/modules` (`components/pages/platform-modules`: institution autocomplete (`components/shared/search-select.tsx`, debounced server search) + the wizard step-2 form, now shared as `components/shared/modules-step.tsx` in editing mode; same API `GET/PUT /api/platform/tenants/[id]/modules`; live institutions only; core modules can be switched off like in the wizard)
- Platform admins `/platform/admins` (`lib/platform-admins/`; new admin is `invited` and gets an emailed link to choose a password, 30 min, resend available; `resetPassword` also accepts `invited` and makes the user `active`)
- Dashboard `/platform` (usage cards show "Not measured yet" until the Phase 3 measurement job exists)

**Not built**
- Module management, platform admins, databases screen
- Email settings (needs `email_templates`, `email_log` tables) and form builder (needs `form_*` tables)
- Institution detail tabs: Forms, Tenant Admins (Modules and Database tabs are done)
- Receipt email, gateway webhook idempotency
- Audit log: `occurredAt` index, "Who" filter, Export

**Suggested next order:** Platform admins (no new tables), Module management (no new tables), Databases, then Email settings and Form builder (they need migrations).

## How work is done

- One module at a time. After each module: run `npx tsc --noEmit` and `npx eslint <changed files>`, say what was and was not tested, give a **commit message as text only** (do not commit or push), and suggest the next module with a short reason.
- After each change also update: the building-blocks table in `CLAUDE.md`, `docs/TASKS.md`, this file, and the knowledge graph: `python -m graphify update .` then `cp graphify-out/graph.json ai-context/knowledge-graph.json`. Only that one file is committed (`graphify-out/` is git-ignored). Index of all instruction files: [README.md](README.md).
- Never install or remove packages (tell the user which one to install). The user runs `npm run platform:generate`, `platform:migration:add` and `platform:migration:deploy` by hand. Never reset or drop a database.
- Never read `.env.local`. Never log or return secrets.

## Things the user must do by hand

- After a schema change run `npm run platform:generate`; until then `tsc` reports new columns (for example `baseValidUntil`) as missing.
- `.env.example` is missing several variables the app reads (JWT, email, encryption keys, payment, trust proxy). Update it.

## Knowledge graph

Built 2026-12-15 from the code only (AST, 246 files, 1562 nodes). Not included: the markdown docs and the four PDFs in `docs/` (the PDF reader `pypdf` is not installed). Query: `python -m graphify query "<question>"`. Installed with `python -m pip install --user graphifyy` because `pip.exe` is blocked by Windows Application Control.

## Design decisions worth remembering

- **Access end date:** an institution's `valid_until` is the latest `period_to` among its **verified** payments. A pending payment changes nothing, verify extends, void can shorten. When the last verified payment is voided the date returns to `subscriptions.base_valid_until`.
- Payments are never deleted: edit a wrong one, or void it with a reason and record again.
- `PAYMENT_REQUIRED_TO_ACTIVATE=true` blocks activation until a payment is verified.
- Suspend needs a reason; the subscription is marked suspended too, and resume restores trial, active or expired by its dates.
- Dates are `YYYY-MM-DD`; money is text (`"12000.50"`).
- Every create API is wrapped in `idempotencyService.run`; every change to platform data is recorded with `auditService.record`.
- A GET route that must run on every request starts with `await connection()`; platform pages export `instant = false`.

## Testing notes

- DB-level tests: a temporary `.tmp-*.mts` script run with `npx tsx --env-file=.env --tsconfig tsconfig.json <file>`; create rows with slug prefix `zz-`, always delete the rows and the script afterwards. Never use a real user's session or token.
- Docker services: `npm run db:up` (Postgres 127.0.0.1:5433, Redis 6379, pgAdmin 5050). The dev server runs on port 3000; do not start a second one.
- If a new endpoint answers "... is not a function", the dev server has a stale Turbopack cache: stop it, delete `.next`, restart.
- Run prettier only on the files you changed (it reformats shadcn files otherwise).
