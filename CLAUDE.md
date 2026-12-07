# Unified-Campus: Rule Book

Follow these rules in every change.

## General
1. **Check first, then create.** Before making any logic, component, hook, type or helper, search the project for one that already exists. Use it (or extend it) when it fits. Create a new one only when nothing does. See "Existing building blocks" below.
2. **Do only what was asked.** Write the least code that solves the task. No extra files, folders, config, helpers or abstractions. Put new code in an existing file when it fits; ask before adding a new file. If something extra seems needed, ask first. Short comments, only where the reason is not obvious. Build one module or step at a time.
3. **Never install or remove packages.** Do not run `npm install` or `npm uninstall`. After the change, tell the user which package to install and why.
4. **Verify before you finish.** Run `npx tsc --noEmit` and `npx eslint <changed files>`. Test the change when it can run. Say clearly what was not tested.
5. **This is Next.js 16, not the one you know.** Read `node_modules/next/dist/docs/` before using a Next.js API. The file is `proxy.ts`, not `middleware.ts`.

## Folder map
| What | Where |
|---|---|
| Tenant pages | `app/tenant/` |
| Platform (Super Admin) pages | `app/platform/`: signed-in pages in the `(app)` route group (sidebar layout), sign-in pages in `auth/` (no sidebar) |
| Common pages (not-found, session-expired, error, loading) | `app/` root |
| Tenant APIs | `app/api/tenant/` |
| Platform APIs | `app/api/platform/` |
| shadcn components | `components/ui/` |
| Page UI (one folder per page) | `components/pages/<page>/index.tsx`, its own parts in `components/pages/<page>/_components/` |
| Shared components | `components/shared/` |
| App layout (sidebar, top bar, page header, menus per portal) | `components/layout/` |
| State (contexts) | `components/context/` |
| Hooks | `hooks/` |
| Feature logic | `lib/<feature>/` |
| Reusable services | `lib/services/<service>/` |
| Helper functions | `utils/` |
| Config (env values and settings) | `config/` |
| Middlewares (run by `proxy.ts`) | `middlewares/<name>/` |
| Platform database schema | `prisma/platform/schema/` (one file per table + `enum.prisma`) |
| Platform migrations, generated contract | `prisma/platform/migration/`, `prisma/platform/generated/` (generated, git-ignored) |
| Platform seed | `prisma/platform/seed/` |
| Prisma configs | `prisma.platform.config.ts`, `prisma.tenant.config.ts` (project root) |

## UI
6. **Reuse shadcn/ui.** Use the components in `components/ui/` before writing custom UI. Add new ones with the shadcn CLI. Do not edit generated shadcn files.
7. **Shared UI goes in `components/shared/`.** Anything used in more than one place (for example a reusable form) is built once there and imported everywhere. Never copy it.
8. **Pages and components are arrow functions** with the default export at the bottom: `const Page = () => {...}; export default Page;`.
    **Page pattern.** `app/<route>/page.tsx` only imports the page from `components/pages/<page>` and returns it. `app/<route>/layout.tsx` holds that route's `metadata` and, when the page needs it, wraps the children in a context provider. A layout that needs hooks (for example the sidebar layout, which reads the auth context) is a client layout and has no `metadata`; the parent layout keeps it. The page itself is `components/pages/<page>/index.tsx`; components used only by this page live in `components/pages/<page>/_components/`. A component that a second page needs moves to `components/shared/` (rule 7).

## State
9. **State lives in `components/context/`.** Contexts manage each module's actions and tasks (user auth, modules, tenant, etc.). Shared state always goes through a context.
    **How many APIs decides it.** A page or module with only 1 to 2 APIs (for example the permission catalog, which only calls `GET /api/platform/permission-catalog`) does not need a context: the page uses `useApi` / `useApiResource` directly. A module with many APIs (create, edit, get all, get by id, delete, etc.) gets its own context first: `components/context/<module>-context.tsx`, provider mounted in the module's `layout.tsx`. The context calls the APIs (through `useApi` / `useApiResource`) and holds the lists and actions; the module's pages only use the context. If a no-context module grows past 2 APIs or a second page needs the same data, add the context then.

## Pages and API
10. **Pages and routes stay thin.** A page only composes components and calls logic. An API route only reads the request, calls the logic and builds the response (cookies included). No business logic, types or validation inside `app/`. Exception: a tiny endpoint that nothing else reuses (such as `/api/health`) may keep its code in `route.ts`.
11. **All API code lives in `app/api/`** (split by portal as in the map). The route imports its logic from `lib/<feature>/index.ts`, and its types and validation from the same folder.
12. **Every API answers in one format** (see rule 20): `{ success, statusCode, message, data, error, pagination, meta? }`. Share types with the frontend using `import type` from `lib/services/response/types.ts`. The browser calls our APIs only through the api client (`api.get/post/...` from `lib/services/api/api.service.ts`), never with a bare `fetch`.
13. **A GET route that must run on every request** (health, live data) starts with `await connection()`, so Next.js does not freeze it at build time.

## Logic (`lib/`)
14. **Feature logic** uses this format:
    ```
    lib/<feature>/
    ├── index.ts        main logic and exports
    ├── types.ts        types for this feature
    └── validation.ts   input validation for this feature
    ```
    A feature folder holds only these three files; helper code goes inside `index.ts` (or `utils/`), never in an extra file. `lib/` logic takes plain values (a cookie string, `RequestContext`) and returns plain results; it never imports `NextRequest`/`NextResponse` or builds a response, so other features can reuse it. A file with only one or two small types may keep them inside itself (for example the seed).
15. **Reusable logic** (used by more than one feature, such as mail or logger) is a service:
    ```
    lib/services/<service>/
    ├── <service>.service.ts   a class, plus its one exported instance (e.g. `export const logger = new LoggerService()`)
    └── types.ts               used when there are 2 or more types (1 small type may stay in the service file)
    ```
16. **Helpers go in `utils/`**, one file per concern (`utils/currency.ts`, `utils/date.ts`). Never define a formatter or helper inline in a page, component or route. Before adding a file, put the helper in the closest existing one; ask before creating a new file.

## Use the existing services
17. **Logging:** logic in `lib/` adds its logs with the logger service (`logger.child("<feature>")`: `info`, `warn`, `error`, ...). Log important steps and every caught error. Never use `console.log`. An unexpected error is answered in the route's `catch` with `response.unexpected(err, "<feature>.<action>")` (logs it, sends the standard 500). `lib/` logic never builds a response.
18. **Tokens:** create and verify every JWT with the JWT service (`jwtService.generate` and `jwtService.verify`). Never call `jsonwebtoken` directly anywhere else.
19. **Caching:** cache with the Redis service (`redisService.getOrSet`, `get`, `set`, `del`). Every key gets an expiry, and the key is deleted when its data changes. Rate limiting is separate: it only runs through the rate-limit service and middleware.
20. **Responses:** every API response is built with the response service (`response.ok`, `created`, `list`, `error`). Never build `NextResponse.json` by hand.

## Middlewares and config
21. **One folder per middleware** in `middlewares/<name>/`:
    ```
    middlewares/<name>/
    ├── middleware.ts   the middleware
    └── types.ts        its types (when there are 2 or more)
    ```
    Settings used by one middleware only live in its own folder (`config.ts`: for example the paths the Super Admin guard covers, `middlewares/platform-auth/config.ts`). Settings shared with other code live in `config/`. The security middleware only checks that a request is well formed and safe; each API validates its own fields in its `lib/<feature>/validation.ts`. `proxy.ts` only imports and runs middlewares. It covers `/api/*` and the Super Admin pages (`/platform/*`): the sign-in gate, the security headers and the per-request CSP. Logic that other features also use goes in `lib/services/`, not inside a middleware.
22. **One config for the project.** Each area has its own file in `config/` (for example `config/redis.config.ts`). `config/index.ts` combines them into one `config` object, used everywhere with `import { config } from "@/config"`. Environment variables are read only in `config/`. Never read `process.env` or hard-code settings anywhere else. Config is server-only, so browser code cannot read it: the sign-in paths are repeated in `components/context/platform-auth-context.tsx` and the auth pages. Change them together with `config.jwt.platform` and `middlewares/platform-auth/config.ts`. Only exceptions: `prisma.*.config.ts` (Prisma loads them itself) and the seed (`prisma/platform/seed/`), which read their own env values.

## Security
23. **Server-only stays on the server.** Database access, tenant DB URLs, encryption keys, JWT secrets and other secrets live in `lib/` or `config/` and are never sent to the browser or returned in an API response.
24. **Validate every input** in the feature's `validation.ts` with zod before using it. Never trust request data. A schema that a form will reuse in the browser must not import `config` or anything server-only (see `lib/platform-auth/validation.ts`).
25. **Never log or return secrets or internal errors.** Log details on the server with the logger. A 500 response never shows details to the client.

## Database (Prisma 8)
26. **Get a database only through `dbService`** (`dbService.platform()`; an institution's database URL from `dbService.tenantUrl(tenantId)`). Never create a Prisma client elsewhere. Query with the ORM: `db.orm.public.<Model>` (`create`, `where(...).first()`, `update`, `deleteAll`...). A write needs a `where` on every path.
27. **Schema: one file per table** in `prisma/<db>/schema/`, enums in `enum.prisma`. Every file starts with `// use prisma-8`. Columns are camelCase with `@map("snake_case")`, ids are `@onCreate(uuid(7))`, every table has `createdAt` and `updatedAt`. Table design follows `docs/Unified-Campus Database Design.pdf`.
28. **Never run `prisma contract emit`, migrations or `db update` yourself, unless the user asks you to in that message.** The user normally runs generate and migrate by hand. After a schema change, say which command to run, and note that `tsc` fails on new columns until they generate. The VS Code Prisma extension shows false errors on Prisma 8 files; check them with a temporary emit into a scratch folder, never into the project.
29. **Never reset or drop a database** to fix a migration or signature problem on your own. Use `db migrate` (or `db update` on a dev database, only when the user asks). A local wipe is the user's call: they run it, or ask for it in that message. Limit it to the Postgres volume (`docker volume rm unified-campus_pgdata`), never Redis or pgAdmin. `npm run platform:seed:reset` (blocked in production) wipes rows only.
30. **Secrets in the database are stored encrypted** with `encryptSecret` / `decryptSecret` (`utils/secret.ts`, keys from `config.secrets`). Passwords use `hashPassword` (`utils/password.ts`). Never store, log or return the plain value.
31. **Seeds are safe to run many times** (check before writing). Add a step as `prisma/platform/seed/<name>.seed.ts` exporting a `Seed`, then list it in `seed/index.ts`. Run: `npm run platform:seed` (needs `tsx`); `npm run platform:seed:reset` wipes all rows first (dev only). Seed values come from `.env` (`SUPER_ADMIN`, `SUPER_ADMIN_PASSWORD`, optional `SEED_ADMIN_NAME`).

## Writes: safe repeat and history
32. **Every create API is wrapped in `idempotencyService.run`** so a retry or double click does not run twice, and **every change to platform data is recorded with `auditService.record`** (pass your transaction when the log must not be lost). The security middleware only checks the Idempotency-Key format; a path that must require the header gets `idempotency: "required"` in `middlewares/security-headers/config.ts`. Exception: APIs that set a session cookie (login, OTP verify) are not wrapped, because a replayed response would not carry the cookie.

## Existing building blocks (use these, do not rebuild)
| Need | Use | File |
|---|---|---|
| Logging | `logger.info/warn/error/...`, `logger.child("scope")`. Never `console.log`. | `lib/services/logger/logger.service.ts` |
| API responses | `response.ok / created / list / error` | `lib/services/response/response.service.ts` |
| Redis cache | `redisService.get / set / del / incr / getOrSet / ping`. Every key gets an expiry. | `lib/services/redis/redis.service.ts` |
| Rate limiting | `rateLimitService.check`, used by the rate-limit middleware. Rules are in `middlewares/rate-limit/config.ts`. | `lib/services/rate-limit/rate-limit.service.ts` |
| Safe repeat of writes | `idempotencyService.run(request, scope, handler)`: saves the first response per Idempotency-Key and replays it for a repeat. Same key with a different request gives 409. Only a successful JSON response is saved; an error response or a throw frees the key. Use it on every create API. | `lib/services/idempotency/idempotency.service.ts` |
| Unexpected errors | in a `catch`: `return response.unexpected(err, "<feature>.<action>")` logs it with the request id and answers the standard 500 | `lib/services/response/response.service.ts` |
| Audit log | `auditService.record({ action: "tenant.created", actorId, tenantId, entity, entityId, before, after, request })`. One table (`audit_logs`) for every module; secrets hidden by field name. On an update pass the full old and new record: only the changed fields are stored. Pass your transaction as 2nd argument to save the log with the change. The sentence is built once at `record` time and stored in `message`; wording per action in `lib/services/audit/messages.ts`. Read: `auditService.list({ tenantId, module, page, viewerId })` returns filtered, paginated rows; `{actor}` in `message` becomes "You" (the viewer), the actor's name, or "A user". | `lib/services/audit/audit.service.ts` |
| Client IP, hide secrets, field diff, text | `clientIp(headers)`, `redact(value)` (secrets hidden, safe JSON), `changedFields(before, after)`, `humanize / formatValue / joinList / capitalize / escapeHtml / initials` | `utils/ip.ts`, `utils/object.ts`, `utils/text.ts` |
| Super Admin sign-in | `lib/platform-auth/index.ts`: `signIn`, `signInWithOtp`, `requestOtp`, `forgotPassword`, `resetPassword`, `signOut`, `authenticate(cookie)` (use in every platform API), `checkSession` / `renewSession` (layouts), `sessionCookie`. Codes and reset links live hashed in Redis. Password changes only through the emailed link. Settings: `config.jwt.platform`. Guard paths: `middlewares/platform-auth/config.ts`. | `lib/platform-auth/` |
| Page and API security headers | `applySecurityHeaders`, `pagePolicy` (per-request CSP nonce for pages; directives in `middlewares/security-headers/config.ts`). Client address: `clientIp` believes proxy headers only when `TRUST_PROXY=true` (`config.network`). Mail links use `APP_URL` (`config.email.appUrl`). In development only, the page policy also allows `unsafe-eval` and inline styles, because the Next.js and React dev tools need them; production keeps the strict nonce policy. | `middlewares/security-headers/middleware.ts` |
| Request timing | adds `meta` (start, end, duration in ms) to responses. | `middlewares/request-timing/middleware.ts` |
| JWT tokens | `jwtService.generate(payload, "access" \| "refresh")`, `jwtService.verify(token, type)` (uses `jsonwebtoken`) | `lib/services/jwt/jwt.service.ts` |
| Calling APIs from the browser | `api.get / post / put / patch / delete<T>(path, body?, { params, idempotent, signal, timeoutMs })` in contexts, components and pages. Always returns the standard response and never throws (network error and timeout come back as a failure). When a call answers `SESSION_EXPIRED` it renews the session once and repeats the call; if the renewal fails it calls `onUnauthorized` (set `api.configure({ refreshPath, onUnauthorized })` in the auth context). `api.list<T>()` is for paginated lists. Only paths starting with `/` are allowed. `idempotent: true` adds an Idempotency-Key. Browser only. | `lib/services/api/api.service.ts` |
| State of API calls in the UI | `useApi(fn)`: one call, gives `run`, `status` (idle, pending, success, failed), `data`, `error` (with field `details`), `message`, `isPending`... `useApiResource({ filters, list, actions })`: a list with `items`, `pagination`, `isLoading`, `isEmpty`, `filters`, `setFilters`, `setPage`, `resetFilters`, `refresh`, and one state per named action (`actions.create.run(body)`, `actions.create.isPending`...). The list reloads after an action succeeds. Newest call wins; open calls are aborted on unmount. Built on `api`. | `hooks/use-api.ts` |
| Super Admin auth state in the browser | `usePlatformAuth()` from the provider mounted in `app/platform/layout.tsx`: `user`, `status` (loading, authenticated, unauthenticated), `isAuthenticated`, `mustChangePassword`, `refreshUser()`, and `actions.signIn / signInWithCode / requestCode / forgotPassword / resetPassword / signOut`, each a `useApi` state (`run`, `isPending`, `error?.details`, `message`). Sets up `api.configure` (renewal and redirect to login). The platform layout sets `export const instant = false`, because the provider reads the URL and every platform page depends on the signed-in user. | `components/context/platform-auth-context.tsx` |
| Shared UI pieces | `Logo` (mark + name; props `name`, `subtitle`, `href`), `FormPanel` (title, description, `formId`, `onSubmit`, fields as children, `actions`, `footer`; without `dialog` it is a narrow page column, with `dialog={{ open, onOpenChange }}` it is a dialog with header, `ScrollArea` body and footer buttons; buttons submit with `form={formId}`), `FormField` (label + any control + the server's field error; the control is a function child so Input, Select, Combobox all fit), `StatusPage` (icon, code, title, text, actions; `className` to fit inside the app layout), `ModeToggle` (theme) | `components/shared/logo.tsx`, `form-panel.tsx`, `form-field.tsx`, `status-page.tsx`, `theme-toggle.tsx` |
| App layout | `AppLayout` (sidebar + top bar with a line under it + content; the window never scrolls: header and sidebar stay fixed, the sidebar menu and the page content each scroll inside a shadcn `ScrollArea`, so a page never adds its own `min-h-screen` or full-height scroll; props `items`, `homeHref`, `subtitle`, `user` `{name,email}`, `onSignOut`), `PageHeader` (title, description, actions), menus in `nav.ts` (`platformNav`, `tenantNav(id)`). A portal's layout.tsx passes its own menu and user: `app/platform/(app)/layout.tsx` (sign-in pages stay in `app/platform/auth`, outside it). A URL with no page shows the 404 inside the layout through the `[...slug]` catch-all and `not-found.tsx` there. `NotFoundPage` (props `homeHref`, `homeLabel`, `className`) is the one 404 component, also used by `app/not-found.tsx`. `/session-expired` is the common "you were signed out" page. `UserNav` (avatar menu in the top bar). `SearchInput` (Ctrl K) is built but not placed in the layout: each page will use it with its own data. | `components/layout/`, `components/pages/not-found/`, `components/shared/search-input.tsx` |
| Institutions (tenants) list | `listTenants(query)` (search by name with `ilike`, status, page; subscription, enabled modules and database health read for the page's ids only, never the database URL) and `getTenantSummary()` (the four cards). APIs: `GET /api/platform/tenants`, `GET /api/platform/tenants/summary`. Browser: `useTenants()` from `components/context/tenants-context.tsx` (provider in `app/platform/(app)/institutions/layout.tsx`; `list` is a `useApiResource`, `summary` a `useApi`; create, edit and status actions are added to `list` with the wizard). Page: `components/pages/platform-institutions`. Also reusable: `formatDate` (`utils/date.ts`) and `DataTable` (`components/shared/data-table.tsx`): every list screen uses it. It takes `source` (the `list` of `useApiResource`), `columns` (`DataColumn[]`: `id`, `header`, `cell(row)` that may return any UI such as a badge or small chart, `className`, `headerClassName`, `hideable`, `defaultHidden`), `rowKey`, `noun`, and the slots `filters`, `search`, `empty`. Pages and rows per page are always server side (the table never slices rows); the user picks visible columns from the Columns menu. Page columns live in `components/pages/<page>/_components/<name>-columns.tsx`. It uses `ListPagination` (`components/shared/list-pagination.tsx`). | `lib/tenants/`, `app/api/platform/tenants/`, `components/shared/list-pagination.tsx` |
| Permission catalog | `getPermissionCatalog()` returns every active module that has actions, each action under its lowest level (`viewer`, `editor`, `manager`, `full_control`). Levels are code, not a table column: `levelOf(module, action)` uses the default by action code (`read` viewer, `create`/`update` editor, `delete`/`export`/`print`/`publish` manager, `settings` full control) and the `module.action` overrides, and throws when an action has neither (the seed checks this). A new action code needs its level added there. API: `GET /api/platform/permission-catalog`; types for the browser in `types.ts`; the page is `components/pages/platform-permission-catalog`. The permission engine (task 13) uses the same `levelOf`. | `lib/permissions/`, `app/api/platform/permission-catalog/route.ts` |
| Sending email | `emailService.send({ to, ...template })` (Gmail via nodemailer). Each mail is a template in `lib/services/email/templates/<name>.template.ts` with its own typed params, built on `layout.ts` (app colours). Escape every value with `escapeHtml` (`utils/text.ts`). | `lib/services/email/email.service.ts` |
| Number spread | `withJitter(value)` | `utils/jitter.ts` |
| Databases | `dbService.platform()` (platform client), `await dbService.tenantUrl(tenantId)` (decrypted institution URL, server-only). Tenant client comes when the tenant schema exists. | `lib/services/db/db.service.ts` |
| Encrypt secrets, hash tokens | `encryptSecret(plain, key)`, `decryptSecret(stored, key)` (AES-256-GCM), `sha256Hex(value)` (tokens are stored as this hash). Keys: `config.secrets`. | `utils/secret.ts` |
| Password hash | `hashPassword(password)` (scrypt, stored as `scrypt$N$salt$hash`; the login check must match this format) | `utils/password.ts` |
| Platform seed | `npm run platform:seed`, `npm run platform:seed:reset`. Steps: `super-admin`, `modules` (21 rows), `module-actions` (the action catalog). `tenants`: 24 sample institutions for development (every list state; matched by slug, existing ones left alone; skipped in production; a real URL from `TENANT_DATABASE_URL` / `TENANT_DATABASE_URL_2` is stored encrypted for the first two, the rest get a placeholder URL; health values are samples, not real checks). The two reference-data steps keep their table equal to the list in the file (add, fix, retire with `is_active = false`), so a release only edits the list and runs the seed. | `prisma/platform/seed/index.ts` |
