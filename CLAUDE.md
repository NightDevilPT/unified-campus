# Unified-Campus: Rule Book

Follow these rules in every change.

## General
1. **Check first, then create.** Before making any logic, component, hook, type or helper, search the project for one that already exists. Use it (or extend it) when it fits. Create a new one only when nothing does.
2. **Keep it minimal.** Write the least code that solves the task. Short comments, only where the reason is not obvious. Build one module or step at a time.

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

## UI
3. **Reuse shadcn/ui.** Use the components in `components/ui/` before writing custom UI. Add new ones with the shadcn CLI. Do not edit generated shadcn files.
4. **Shared UI goes in `components/shared/`.** Anything used in more than one place (for example a reusable form) is built once there and imported everywhere. Never copy it.

## State
5. **State lives in `components/context/`.** Contexts manage each module's actions and tasks (user auth, modules, tenant, etc.). Shared state always goes through a context.

## Pages and API
6. **Pages and routes stay thin.** A page only composes components and calls logic. An API route only reads the request and returns the response. No business logic, types or validation inside `app/`.
7. **All API code lives in `app/api/`** (split by portal as in the map). The route imports its logic from `lib/<feature>/index.ts`, and its types and validation from the same folder.

## Logic (`lib/`)
8. **Feature logic** uses this format:
   ```
   lib/<feature>/
   ├── index.ts        main logic and exports
   ├── types.ts        types for this feature
   └── validation.ts   input validation for this feature
   ```
9. **Reusable logic** (used by more than one feature, such as mail or logger) goes in:
   ```
   lib/services/<service>/
   ├── service.ts      the service
   └── types.ts        its types
   ```
10. **Helpers go in `utils/`**, one file per concern (`utils/currency.ts`, `utils/date.ts`). Never define a formatter or helper inline in a page, component or route.

## Security
11. **Server-only stays on the server.** Database access, tenant DB URLs, encryption keys and secrets live in `lib/` and are never sent to the browser or returned in an API response.
12. **Validate every input** in the feature's `validation.ts` before using it. Never trust request data.
