# Unified-Campus

A multi-tenant school and college platform. One **Super Admin portal** manages institutions (tenants), their modules, subscriptions and payments. Each institution gets its own database and its own portal.

**Status:** the Super Admin portal is being built first. The tenant portal and tenant database schema come later (see [docs/TASKS.md](docs/TASKS.md)).

## Stack

- Next.js 16 (App Router, `proxy.ts`), React 19, TypeScript
- Tailwind CSS v4, shadcn/ui on base-ui
- Prisma 8 (RC) with PostgreSQL, Redis (cache, rate limit, one-time codes)
- Cloudflare R2 for files (logos, payment proofs), Gmail (nodemailer) for email
- Docker Compose for local Postgres, pgAdmin and Redis

## What is built (Super Admin portal)

| Area | Where |
|---|---|
| Sign-in, OTP, forgot and reset password, session renewal | `/platform/auth/*` |
| Dashboard: counts, expiring soon, recent activity | `/platform` |
| Institutions: list with payment badge, setup wizard (Details → Modules → Payment → Review), detail page, edit, suspend and resume, archive | `/platform/institutions` |
| Subscriptions and payments: summary cards, filters, verify, record payment | `/platform/payments` |
| Payment page: institution, payment facts, proof file | `/platform/payments/[paymentId]` |
| Permission catalog | `/platform/permissions` |
| Audit log: filter by area, result and dates | `/platform/audit-log` |

Not built yet: module management, form builder, platform admins, email settings, database configuration, and everything in the tenant portal.

### How payments change access

An institution's access end date (`valid_until`) is the latest `period_to` among its **verified** payments. A pending payment changes nothing, verifying extends access, and voiding can shorten it. Payments are never deleted: a wrong entry is edited, or voided with a reason and recorded again. When the last verified payment is voided, the date returns to the one agreed before payments moved it (`subscriptions.base_valid_until`).

Set `PAYMENT_REQUIRED_TO_ACTIVATE=true` to block activation until a payment is verified.

## Getting started

Requirements: Node.js, Docker, and a Cloudflare R2 bucket (or any S3-compatible storage) for file uploads.

```bash
npm install
cp .env.example .env        # then fill in your own values (see below)
npm run db:up               # Postgres, pgAdmin, Redis
npm run platform:generate   # build the Prisma contract
npm run platform:migration:deploy
npm run platform:seed       # creates the first Super Admin and the module catalog
npm run dev
```

Open [http://localhost:3000/platform/auth/login](http://localhost:3000/platform/auth/login) and sign in with the Super Admin from your `.env`.

### Environment variables

Copy `.env.example` and set your own values. Never commit `.env`. Settings are read only in `config/`.

| Group | Variables |
|---|---|
| Database and cache | `PLATFORM_DATABASE_URL`, `REDIS_URL`, optional `TENANT_DATABASE_URL`, `TENANT_DATABASE_URL_2` (sample institutions) |
| Auth | `JWT_SECRET`, `JWT_ISSUER`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` |
| Secrets in the database | `SECRETS_ENCRYPTION_KEYS`, `SECRETS_ENCRYPTION_KEY_ID` |
| Email | `EMAIL_ID`, `EMAIL_PASSWORD`, `APP_URL` (used in mail links) |
| Storage | `STORAGE_ACCOUNT_ID`, `STORAGE_ACCESS_KEY_ID`, `STORAGE_SECRET_ACCESS_KEY`, `STORAGE_ENDPOINT`, `STORAGE_BUCKET`, optional `STORAGE_REGION` |
| Behaviour | `PAYMENT_REQUIRED_TO_ACTIVATE`, `TRUST_PROXY` |
| Seed | `SUPER_ADMIN`, `SUPER_ADMIN_PASSWORD`, optional `SEED_ADMIN_NAME` |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Run, build and serve the app |
| `npm run lint` | ESLint |
| `npx tsc --noEmit` | Type check (run this and lint before every commit) |
| `npm run db:up` / `db:down` / `db:logs` | Start, stop and read the Docker databases |
| `npm run platform:generate` | Emit the Prisma contract after a schema change |
| `npm run platform:migration:add` | Plan a new migration from the schema |
| `npm run platform:migration:deploy` | Apply migrations |
| `npm run platform:migration:status` | Show migration status |
| `npm run platform:seed` | Safe-to-repeat seed (Super Admin, modules, action catalog, dev sample institutions) |
| `npm run platform:seed:reset` | Wipe rows then seed (development only) |

After changing a file in `prisma/platform/schema/`, run `platform:generate`, then `platform:migration:add` and `platform:migration:deploy`. `tsc` reports new columns as missing until you generate.

## Project layout

| What | Where |
|---|---|
| Pages (thin) | `app/platform/(app)/`, sign-in in `app/platform/auth/` |
| APIs | `app/api/platform/` |
| Page UI | `components/pages/<page>/` |
| Shared UI, layout, contexts | `components/shared/`, `components/layout/`, `components/context/` |
| Feature logic | `lib/<feature>/` (`index.ts`, `types.ts`, `validation.ts`) |
| Reusable services (logger, redis, jwt, email, storage, audit, response, ...) | `lib/services/` |
| Helpers | `utils/` |
| Config | `config/` |
| Middlewares (run by `proxy.ts`) | `middlewares/` |
| Database schema, migrations, seed | `prisma/platform/` |
| Requirements and design documents | `docs/` |

## For contributors and AI assistants

The rules for every change (check before creating, thin pages and routes, one response format, existing services, security and database rules) are in [CLAUDE.md](CLAUDE.md). It also lists the existing building blocks to reuse. Task order and progress are in [docs/TASKS.md](docs/TASKS.md).

Every create API is wrapped in the idempotency service, and every change to platform data is recorded with the audit service.
