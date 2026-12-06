import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";

type Db = PlatformDb;
type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];

const log = logger.child("seed:clean");

// Deletes ALL rows of every platform table (children before parents). Tables and migrations
// stay. This wipes tenant database URLs, payments and the audit log too. All or nothing.
// When you add a table, add a step here: the check below fails if one is missing.
const steps: [table: string, run: (tx: Tx) => PromiseLike<unknown>][] = [
  ["auth_events", (tx) => tx.orm.public.AuthEvent.where((r) => r.id.isNotNull()).deleteAll()],
  ["auth_tokens", (tx) => tx.orm.public.AuthToken.where((r) => r.id.isNotNull()).deleteAll()],
  ["platform_audit_log", (tx) => tx.orm.public.PlatformAuditLog.where((r) => r.id.isNotNull()).deleteAll()],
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

export const cleanPlatformDb = async (db: Db): Promise<void> => {
  const covered = new Set(steps.map(([table]) => table));
  const missing = Object.keys(dbService.platformContract.storage.namespaces.public.entries.table).filter(
    (table) => !covered.has(table),
  );
  if (missing.length) throw new Error(`clean.ts has no step for: ${missing.join(", ")}`);

  await db.transaction(async (tx) => {
    for (const [, run] of steps) await run(tx);
  });
  log.warn("platform database cleaned (all rows removed)");
};
