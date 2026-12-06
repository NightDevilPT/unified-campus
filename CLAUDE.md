# Unified-Campus: Rule Book

Follow these rules in every change.

## General
1. **Check first, then create.** Before making any logic, component, hook, type or helper, search the project for one that already exists. Use it (or extend it) when it fits. Create a new one only when nothing does. See "Existing building blocks" below.
2. **Do only what was asked.** Write the least code that solves the task. No extra files, folders, config, helpers or abstractions. If something extra seems needed, ask first. Short comments, only where the reason is not obvious. Build one module or step at a time.
3. **Never install or remove packages.** Do not run `npm install` or `npm uninstall`. After the change, tell the user which package to install and why.
4. **Verify before you finish.** Run `npx tsc --noEmit` and `npx eslint <changed files>`. Test the change when it can run. Say clearly what was not tested.
5. **This is Next.js 16, not the one you know.** Read `node_modules/next/dist/docs/` before using a Next.js API. The file is `proxy.ts`, not `middleware.ts`.

## Folder map
| What | Where |
|---|---|
| Tenant pages | `app/tenant/` |
| Platform (Super Admin) pages | `app/platform/` |
| Common pages (not-found, error, loading) | `app/` root |
| Tenant APIs | `app/api/tenant/` |
| Platform APIs | `app/api/platform/` |
| shadcn components | `components/ui/` |
| Shared components | `components/shared/` |
| State (contexts) | `components/context/` |
| Feature logic | `lib/<feature>/` |
| Reusable services | `lib/services/<service>/` |
| Helper functions | `utils/` |
| Config (env values and settings) | `config/` |
| Middlewares (run by `proxy.ts`) | `middlewares/<name>/` |

## UI
6. **Reuse shadcn/ui.** Use the components in `components/ui/` before writing custom UI. Add new ones with the shadcn CLI. Do not edit generated shadcn files.
7. **Shared UI goes in `components/shared/`.** Anything used in more than one place (for example a reusable form) is built once there and imported everywhere. Never copy it.
8. **Pages and components are arrow functions** with the default export at the bottom: `const Page = () => {...}; export default Page;`.

## State
9. **State lives in `components/context/`.** Contexts manage each module's actions and tasks (user auth, modules, tenant, etc.). Shared state always goes through a context.

## Pages and API
10. **Pages and routes stay thin.** A page only composes components and calls logic. An API route only reads the request and returns the response. No business logic, types or validation inside `app/`. Exception: a tiny endpoint that nothing else reuses (such as `/api/health`) may keep its code in `route.ts`.
11. **All API code lives in `app/api/`** (split by portal as in the map). The route imports its logic from `lib/<feature>/index.ts`, and its types and validation from the same folder.
12. **Every API answers in one format** (see rule 20): `{ success, statusCode, message, data, error, pagination, meta? }`. Share types with the frontend using `import type` from `lib/services/response/types.ts`.
13. **A GET route that must run on every request** (health, live data) starts with `await connection()`, so Next.js does not freeze it at build time.

## Logic (`lib/`)
14. **Feature logic** uses this format:
    ```
    lib/<feature>/
    ├── index.ts        main logic and exports
    ├── types.ts        types for this feature
    └── validation.ts   input validation for this feature
    ```
15. **Reusable logic** (used by more than one feature, such as mail or logger) is a service:
    ```
    lib/services/<service>/
    ├── <service>.service.ts   a class, plus its one exported instance (e.g. `export const logger = new LoggerService()`)
    └── types.ts               used when there are 2 or more types (1 small type may stay in the service file)
    ```
16. **Helpers go in `utils/`**, one file per concern (`utils/currency.ts`, `utils/date.ts`). Never define a formatter or helper inline in a page, component or route.

## Use the existing services
17. **Logging:** logic in `lib/` adds its logs with the logger service (`logger.child("<feature>")`: `info`, `warn`, `error`, ...). Log important steps and every caught error. Never use `console.log`.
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
    Its settings live in `config/`, which may `import type` from the middleware's `types.ts`. `proxy.ts` only imports and runs middlewares (it covers `/api/*`). Logic that other features also use goes in `lib/services/`, not inside a middleware.
22. **One config for the project.** Each area has its own file in `config/` (for example `config/rate-limit.config.ts`). `config/index.ts` combines them into one `config` object, used everywhere with `import { config } from "@/config"`. Environment variables are read only in `config/`. Never read `process.env` or hard-code settings anywhere else. Config is server-only.

## Security
23. **Server-only stays on the server.** Database access, tenant DB URLs, encryption keys, JWT secrets and other secrets live in `lib/` or `config/` and are never sent to the browser or returned in an API response.
24. **Validate every input** in the feature's `validation.ts` before using it. Never trust request data.
25. **Never log or return secrets or internal errors.** Log details on the server with the logger. A 500 response never shows details to the client.

## Existing building blocks (use these, do not rebuild)
| Need | Use | File |
|---|---|---|
| Logging | `logger.info/warn/error/...`, `logger.child("scope")`. Never `console.log`. | `lib/services/logger/logger.service.ts` |
| API responses | `response.ok / created / list / error` | `lib/services/response/response.service.ts` |
| Redis cache | `redisService.get / set / del / incr / getOrSet / ping`. Every key gets an expiry. | `lib/services/redis/redis.service.ts` |
| Rate limiting | `rateLimitService.check`, used by the rate-limit middleware. Rules are in `config/rate-limit.config.ts`. | `lib/services/rate-limit/rate-limit.service.ts` |
| Request timing | adds `meta` (start, end, duration in ms) to responses. | `middlewares/request-timing/middleware.ts` |
| JWT tokens | `jwtService.generate(payload, "access" \| "refresh")`, `jwtService.verify(token, type)` (uses `jsonwebtoken`) | `lib/services/jwt/jwt.service.ts` |
| Sending email | `emailService.send({ to, ...template })` (Gmail via nodemailer). Each mail is a template in `lib/services/email/templates/<name>.template.ts` with its own typed params, built on `layout.ts` (app colours). Escape every value with `escapeHtml` (`utils/html.ts`). | `lib/services/email/email.service.ts` |
| Number spread | `withJitter(value)` | `utils/jitter.ts` |
