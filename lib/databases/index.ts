import { config } from "@/config";
import type { Result } from "@/lib/platform-auth/types";
import { auditService } from "@/lib/services/audit/audit.service";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { encryptSecret } from "@/utils/secret";
import { likePattern } from "@/utils/text";
import type {
  DatabaseDetail,
  DatabaseListItem,
  DatabaseSummary,
  DbHealth,
  MeasureAllResult,
  MeasureResult,
  UsageSnapshot,
} from "./types";
import type { DatabaseListInput, ReplaceUrlInput } from "./validation";

const log = logger.child("databases");

type Actor = { id: string; fullName?: string };
type Req = { headers: Headers };

const HISTORY_ROWS = 10;
const MEASURE_AT_ONCE = 5; // "Measure all": this many institutions are checked at the same time

const snapshotView = (r: {
  measuredAt: Date;
  dbBytes: number;
  filesBytes: number;
}): UsageSnapshot => ({
  measuredAt: new Date(r.measuredAt).toISOString(),
  dbBytes: r.dbBytes,
  filesBytes: r.filesBytes,
});

// One page of institutions with where their data lives, its size and health. The size is the latest saved
// measurement (the page never connects to an institution's database).
export const listDatabases = async (
  { search, health, page, pageSize }: DatabaseListInput,
  db: PlatformDb = dbService.platform(),
) => {
  const { Tenant, TenantDatabase, TenantUsageSnapshot } = db.orm.public;
  let tenants = Tenant.where((r) => r.id.isNotNull());
  if (search) tenants = tenants.where((r) => r.name.ilike(likePattern(search)));
  if (health) {
    const ids = (await TenantDatabase.where({ health }).all()).map(
      (d) => d.tenantId,
    );
    if (!ids.length)
      return { items: [] as DatabaseListItem[], page, pageSize, total: 0 };
    tenants = tenants.where((r) => r.id.in(ids));
  }

  const [{ total }, rows] = await Promise.all([
    tenants.aggregate((a) => ({ total: a.count() })),
    tenants
      .orderBy([(r) => r.name.asc(), (r) => r.id.asc()])
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all(),
  ]);

  const ids = rows.map((r) => r.id);
  const [databases, snapshots] = ids.length
    ? await Promise.all([
        TenantDatabase.where((r) => r.tenantId.in(ids)).all(),
        TenantUsageSnapshot.where((r) => r.tenantId.in(ids))
          .orderBy((r) => r.measuredAt.desc())
          .limit(ids.length * 20)
          .all(),
      ])
    : [[], []];
  const databaseOf = new Map(databases.map((d) => [d.tenantId, d]));
  const latestOf = new Map<string, (typeof snapshots)[number]>();
  for (const s of snapshots)
    if (!latestOf.has(s.tenantId)) latestOf.set(s.tenantId, s);

  const items = rows.map((t): DatabaseListItem => {
    const d = databaseOf.get(t.id);
    const s = latestOf.get(t.id);
    return {
      tenantId: t.id,
      name: t.name,
      slug: t.slug,
      status: t.status,
      host: d?.host ?? null,
      health: (d?.health ?? "unknown") as DbHealth,
      dbBytes: s?.dbBytes ?? null,
      filesBytes: s?.filesBytes ?? null,
      measuredAt: s ? new Date(s.measuredAt).toISOString() : null,
      migrationVersion: d?.migrationVersion ?? null,
    };
  });
  return { items, page, pageSize, total: total ?? 0 };
};

// The numbers above the list.
export const getDatabaseSummary = async (
  db: PlatformDb = dbService.platform(),
): Promise<DatabaseSummary> => {
  const { TenantDatabase } = db.orm.public;
  const count = async (health?: DbHealth) =>
    (
      await (
        health
          ? TenantDatabase.where({ health })
          : TenantDatabase.where((r) => r.tenantId.isNotNull())
      ).aggregate((a) => ({ n: a.count() }))
    ).n ?? 0;
  const [institutions, connected, unreachable, unknown] = await Promise.all([
    count(),
    count("connected"),
    count("unreachable"),
    count("unknown"),
  ]);
  return { institutions, connected, unreachable, unknown };
};

// One institution's database facts, its latest size and the last few measurements. Never the URL.
export const getDatabase = async (
  tenantId: string,
  db: PlatformDb = dbService.platform(),
): Promise<DatabaseDetail | null> => {
  const { Tenant, TenantDatabase, TenantUsageSnapshot } = db.orm.public;
  const [tenant, database, snapshots] = await Promise.all([
    Tenant.where({ id: tenantId }).first(),
    TenantDatabase.where({ tenantId }).first(),
    TenantUsageSnapshot.where({ tenantId })
      .orderBy((r) => r.measuredAt.desc())
      .limit(HISTORY_ROWS)
      .all(),
  ]);
  if (!tenant || !database) return null;
  const history = snapshots.map(snapshotView);
  return {
    tenantId,
    name: tenant.name,
    slug: tenant.slug,
    status: tenant.status,
    host: database.host,
    mode: database.connectionMode,
    health: database.health as DbHealth,
    lastCheckedAt: database.lastCheckedAt
      ? new Date(database.lastCheckedAt).toISOString()
      : null,
    lastError: database.lastError,
    urlReplacedAt: database.urlReplacedAt
      ? new Date(database.urlReplacedAt).toISOString()
      : null,
    migrationVersion: database.migrationVersion,
    latest: history[0] ?? null,
    history,
  };
};

// Connects with the saved URL: checks health, and when it answers measures the database and the files kept
// for this institution and saves one snapshot. Student and staff counts stay 0 until the institution's own
// tables exist. The result is saved either way (health, time, short error without credentials).
export const measureDatabase = async (
  tenantId: string,
  db: PlatformDb = dbService.platform(),
): Promise<Result<MeasureResult>> => {
  const { TenantDatabase, TenantUsageSnapshot, StoredFile } = db.orm.public;
  if (!(await TenantDatabase.where({ tenantId }).first()))
    return { ok: false, error: { code: "NOT_FOUND" } };

  let size: { ok: true; bytes: number } | { ok: false; error: string };
  try {
    size = await dbService.databaseSize(await dbService.tenantUrl(tenantId));
  } catch (err) {
    log.error("saved database URL could not be used", {
      tenantId,
      error: err instanceof Error ? err.message : err,
    });
    size = { ok: false, error: "The saved database URL could not be read." };
  }

  const now = new Date();
  await TenantDatabase.where({ tenantId }).updateAll({
    health: size.ok ? "connected" : "unreachable",
    lastCheckedAt: now,
    lastError: size.ok ? null : size.error,
  });
  if (size.ok) {
    const files = await StoredFile.where({ tenantId }).all();
    await TenantUsageSnapshot.create({
      tenantId,
      measuredAt: now,
      dbBytes: size.bytes,
      filesBytes: files.reduce((sum, f) => sum + f.sizeBytes, 0),
      studentsCount: 0,
      staffUsersCount: 0,
    });
  }
  return {
    ok: true,
    data: {
      tenantId,
      health: size.ok ? "connected" : "unreachable",
      error: size.ok ? null : size.error,
    },
  };
};

// "Measure all sizes": every institution, a few at a time so one slow host does not hold up the rest.
export const measureAllDatabases = async (
  db: PlatformDb = dbService.platform(),
): Promise<MeasureAllResult> => {
  const ids = (
    await db.orm.public.TenantDatabase.where((r) =>
      r.tenantId.isNotNull(),
    ).all()
  ).map((d) => d.tenantId);
  let connected = 0;
  for (let i = 0; i < ids.length; i += MEASURE_AT_ONCE) {
    const batch = await Promise.all(
      ids.slice(i, i + MEASURE_AT_ONCE).map((id) => measureDatabase(id, db)),
    );
    connected += batch.filter(
      (r) => r.ok && r.data.health === "connected",
    ).length;
  }
  return { checked: ids.length, connected, failed: ids.length - connected };
};

// Replaces the database URL of one institution. Nothing is moved: the data stays in the old database, so the
// screen asks the user to confirm first. The new URL is tested here (the browser's test is not trusted), must
// not be the database of another institution, and is saved encrypted. The audit row holds the hosts only.
export const replaceDatabaseUrl = async (
  tenantId: string,
  { databaseUrl }: ReplaceUrlInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<DatabaseDetail>> => {
  const { Tenant, TenantDatabase } = db.orm.public;
  const [tenant, current] = await Promise.all([
    Tenant.where({ id: tenantId }).first(),
    TenantDatabase.where({ tenantId }).first(),
  ]);
  if (!tenant || !current) return { ok: false, error: { code: "NOT_FOUND" } };
  if (tenant.status === "archived")
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "An archived institution cannot be changed.",
      },
    };

  const fail = (message: string): Result<DatabaseDetail> => ({
    ok: false,
    error: {
      code: "VALIDATION_ERROR",
      details: [{ field: "databaseUrl", message }],
    },
  });

  // Another institution already uses this database.
  for (const other of await TenantDatabase.where((r) =>
    r.tenantId.isNotNull(),
  ).all()) {
    if (other.tenantId === tenantId || !other.dbUrlEncrypted) continue;
    try {
      if (
        dbService.sameDatabase(
          await dbService.tenantUrl(other.tenantId),
          databaseUrl,
        )
      )
        return fail("Another institution already uses this database.");
    } catch {
      // an unreadable URL of another institution cannot be the same one
    }
  }

  const test = await dbService.testConnection(databaseUrl);
  if (!test.ok) return fail(test.error);

  const keyId = config.secrets.keyId;
  const key = config.secrets.keys[keyId];
  if (!key) throw new Error("The current encryption key is not available");
  const host = dbService.hostOf(databaseUrl);
  const now = new Date();
  await db.transaction(async (tx) => {
    await tx.orm.public.TenantDatabase.where({ tenantId }).updateAll({
      dbUrlEncrypted: encryptSecret(databaseUrl, key),
      encryptionKeyId: keyId,
      host,
      health: "connected",
      lastCheckedAt: now,
      lastError: null,
      migrationVersion: null, // belongs to the old database until the new one is read
      urlReplacedAt: now,
      urlReplacedById: actor.id,
    });
    await auditService.record(
      {
        action: "tenant.database_replaced",
        actorId: actor.id,
        tenantId,
        entity: "tenant_database",
        entityId: tenantId,
        before: { host: current.host },
        after: { host },
        request,
      },
      tx,
    );
  });
  log.info("database url replaced", { tenantId, host });
  return { ok: true, data: (await getDatabase(tenantId, db))! };
};
