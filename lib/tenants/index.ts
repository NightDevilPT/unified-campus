import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import {
  EXPIRING_DAYS,
  type TenantListItem,
  type TenantSummary,
} from "./types";
import type { TenantListInput } from "./validation";

// Escapes the characters that mean something in a LIKE pattern, so a search for "50%" finds "50%".
const likePattern = (text: string) => `%${text.replace(/[\%_]/g, "\$&")}%`;

const isoDay = (value: Date | string) =>
  (typeof value === "string" ? value : value.toISOString()).slice(0, 10);

// One page of institutions with their subscription, number of modules and database health.
// The relations are read in three extra queries for the ids of this page only (no N+1).
export const listTenants = async (
  query: TenantListInput,
  db: PlatformDb = dbService.platform(),
) => {
  const { search, status, page, pageSize } = query;

  let tenants = db.orm.public.Tenant.where((r) => r.id.isNotNull());
  if (status) tenants = tenants.where({ status });
  if (search) tenants = tenants.where((r) => r.name.ilike(likePattern(search)));

  const [{ total }, rows] = await Promise.all([
    tenants.aggregate((a) => ({ total: a.count() })),
    tenants
      .orderBy([(r) => r.createdAt.desc(), (r) => r.id.desc()])
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all(),
  ]);

  const ids = rows.map((r) => r.id);
  const [subscriptions, modules, databases] = ids.length
    ? await Promise.all([
        db.orm.public.Subscription.where((r) => r.tenantId.in(ids)).all(),
        db.orm.public.TenantModule.where((r) => r.tenantId.in(ids))
          .where({ enabled: true })
          .all(),
        db.orm.public.TenantDatabase.where((r) => r.tenantId.in(ids)).all(),
      ])
    : [[], [], []];

  const subscriptionOf = new Map(subscriptions.map((s) => [s.tenantId, s]));
  const databaseOf = new Map(databases.map((d) => [d.tenantId, d]));
  const modulesOf = new Map<string, number>();
  for (const m of modules)
    modulesOf.set(m.tenantId, (modulesOf.get(m.tenantId) ?? 0) + 1);

  const items = rows.map((row): TenantListItem => {
    const sub = subscriptionOf.get(row.id);
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      institutionType: row.institutionType,
      status: row.status,
      subscription: sub
        ? {
            status: sub.status,
            isTrial: sub.isTrial,
            validUntil: isoDay(sub.validUntil),
          }
        : null,
      modulesEnabled: modulesOf.get(row.id) ?? 0,
      databaseHealth: databaseOf.get(row.id)?.health ?? null,
    };
  });
  return { items, page, pageSize, total: total ?? 0 };
};

// The four numbers above the list.
export const getTenantSummary = async (
  db: PlatformDb = dbService.platform(),
): Promise<TenantSummary> => {
  const today = isoDay(new Date());
  const soon = isoDay(new Date(Date.now() + EXPIRING_DAYS * 86_400_000));
  const { Tenant, Subscription } = db.orm.public;

  const [active, onTrial, expiringSoon, expired, suspended] = await Promise.all(
    [
      Tenant.where({ status: "active" }).aggregate((a) => ({ n: a.count() })),
      Subscription.where({ status: "trial" }).aggregate((a) => ({
        n: a.count(),
      })),
      Subscription.where({ status: "active" })
        .where((r) => r.validUntil.gte(today))
        .where((r) => r.validUntil.lte(soon))
        .aggregate((a) => ({ n: a.count() })),
      Subscription.where({ status: "expired" }).aggregate((a) => ({
        n: a.count(),
      })),
      Subscription.where({ status: "suspended" }).aggregate((a) => ({
        n: a.count(),
      })),
    ],
  );
  return {
    active: active.n ?? 0,
    onTrial: onTrial.n ?? 0,
    expiringSoon: expiringSoon.n ?? 0,
    paused: (expired.n ?? 0) + (suspended.n ?? 0),
  };
};
