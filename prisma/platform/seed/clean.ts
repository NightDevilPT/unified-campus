import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";

type Db = PlatformDb;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const log = logger.child("seed:clean");

// Deletes ALL rows of every platform table (children before parents). Tables and migrations
// stay. This wipes tenant database URLs, payments and the audit log too. All or nothing.
// When you add a table, add a step here: the check below fails if one is missing.
const steps: [table: string, run: (tx: Tx) => PromiseLike<unknown>][] = [
  ["idempotency_keys", (tx) => tx.orm.public.IdempotencyKey.where((r) => r.id.isNotNull()).deleteAll()],
  ["auth_tokens", (tx) => tx.orm.public.AuthToken.where((r) => r.id.isNotNull()).deleteAll()],
  ["audit_logs", (tx) => tx.orm.public.AuditLog.where((r) => r.id.isNotNull()).deleteAll()],
  ["payment_entries", (tx) => tx.orm.public.PaymentEntry.where((r) => r.id.isNotNull()).deleteAll()],
  ["tenant_usage_snapshots", (tx) => tx.orm.public.TenantUsageSnapshot.where((r) => r.id.isNotNull()).deleteAll()],
  ["tenant_modules", (tx) => tx.orm.public.TenantModule.where((r) => r.tenantId.isNotNull()).deleteAll()],
  ["tenant_databases", (tx) => tx.orm.public.TenantDatabase.where((r) => r.tenantId.isNotNull()).deleteAll()],
  ["subscriptions", (tx) => tx.orm.public.Subscription.where((r) => r.id.isNotNull()).deleteAll()],
  // tenants.logo_file_id and stored_files.tenant_id point at each other: cut the loop first.
  ["tenants.logo", (tx) => tx.orm.public.Tenant.where((r) => r.logoFileId.isNotNull()).updateAll({ logoFileId: null })],
  ["stored_files", (tx) => tx.orm.public.StoredFile.where((r) => r.id.isNotNull()).deleteAll()],
  ["tenants", (tx) => tx.orm.public.Tenant.where((r) => r.id.isNotNull()).deleteAll()],
  ["module_actions", (tx) => tx.orm.public.ModuleAction.where((r) => r.moduleCode.isNotNull()).deleteAll()],
  ["modules", (tx) => tx.orm.public.Module.where((r) => r.code.isNotNull()).deleteAll()],
  // platform_users.created_by points at itself: clear it before deleting the rows.
  ["platform_users.created_by", (tx) => tx.orm.public.PlatformUser.where((r) => r.createdById.isNotNull()).updateAll({ createdById: null })],
  ["platform_users", (tx) => tx.orm.public.PlatformUser.where((r) => r.id.isNotNull()).deleteAll()],
];

// What cleaning one seed step removes: its own rows and every table that points at them (a row cannot
// stay when the row it points at is deleted). Step names are the Seed names in index.ts.
const logs = ["idempotency_keys", "auth_tokens", "audit_logs"];
const tenantTables = [
  "payment_entries",
  "tenant_usage_snapshots",
  "tenant_modules",
  "tenant_databases",
  "subscriptions",
  "tenants.logo",
  "stored_files",
  "tenants",
];
export const CLEAN_TABLES: Record<string, string[]> = {
  "super-admin": [
    ...logs,
    ...tenantTables,
    "platform_users.created_by",
    "platform_users",
  ],
  modules: ["tenant_modules", "module_actions", "modules"],
  "module-actions": ["module_actions"],
  tenants: [...logs, ...tenantTables],
};

// Deletes the rows of the named seed steps (see CLEAN_TABLES), or of every table when no names are given.
// Tables and migrations stay. All or nothing.
export const cleanPlatformDb = async (db: Db, names?: string[]): Promise<void> => {
  const covered = new Set(steps.map(([table]) => table));
  const missing = Object.keys(dbService.platformContract.storage.namespaces.public.entries.table).filter(
    (table) => !covered.has(table),
  );
  if (missing.length) throw new Error(`clean.ts has no step for: ${missing.join(", ")}`);

  const wanted = names && new Set(names.flatMap((name) => CLEAN_TABLES[name] ?? (() => { throw new Error(`clean.ts has no tables for "${name}"`); })()));
  await db.transaction(async (tx) => {
    for (const [table, run] of steps) if (!wanted || wanted.has(table)) await run(tx);
  });
  log.warn(names ? `cleaned: ${names.join(", ")}` : "platform database cleaned (all rows removed)");
};
