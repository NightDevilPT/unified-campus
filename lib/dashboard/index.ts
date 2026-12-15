import { getPaymentsSummary } from "@/lib/payments";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { getTenantSummary } from "@/lib/tenants";
import { EXPIRING_DAYS } from "@/lib/tenants/types";
import { dateAfterDays, isoDay } from "@/utils/date";
import { capitalize, humanize } from "@/utils/text";
import { DASHBOARD_LIST_SIZE, type DashboardData } from "./types";

// Short wording of each action for the activity list (the full sentence is in the audit log).
const ACTIVITY_LABELS: Record<string, string> = {
  "tenant.created": "Institution added",
  "tenant.activated": "Institution activated",
  "tenant.suspended": "Institution suspended",
  "tenant.resumed": "Institution resumed",
  "tenant.archived": "Institution archived",
  "tenant.modules_updated": "Modules updated",
  "payment.recorded": "Payment recorded",
  "payment.updated": "Payment corrected",
  "payment.verified": "Payment verified",
  "payment.voided": "Payment voided",
};

const SNAPSHOT_SCAN = 1000; // newest measurements read to find the latest one of each institution

// The numbers and short lists of the platform dashboard, read in parallel.
export const getDashboard = async (
  db: PlatformDb = dbService.platform(),
): Promise<DashboardData> => {
  const { Tenant, Subscription, TenantUsageSnapshot, AuditLog } = db.orm.public;
  const soon = dateAfterDays(EXPIRING_DAYS);

  const [summary, payments, total, snapshots, dueSubs, log] = await Promise.all(
    [
      getTenantSummary(db),
      getPaymentsSummary(db),
      Tenant.where((r) => r.id.isNotNull()).aggregate((a) => ({
        n: a.count(),
      })),
      TenantUsageSnapshot.where((r) => r.id.isNotNull())
        .orderBy((r) => r.measuredAt.desc())
        .limit(SNAPSHOT_SCAN)
        .all(),
      // Subscriptions that ended or end within the window and are not already paused by hand.
      Subscription.where((r) => r.validUntil.lte(soon))
        .where((r) => r.status.in(["active", "trial", "expired"]))
        .orderBy((r) => r.validUntil.asc())
        .limit(DASHBOARD_LIST_SIZE * 4)
        .all(),
      // Business events only: sign-ins would bury them.
      AuditLog.where((r) => r.module.in(["tenant", "payment"]))
        .orderBy([(r) => r.occurredAt.desc(), (r) => r.id.desc()])
        .limit(DASHBOARD_LIST_SIZE)
        .all(),
    ],
  );

  // The latest measurement of each institution (rows come newest first).
  const latest = new Map<string, (typeof snapshots)[number]>();
  for (const s of snapshots)
    if (!latest.has(s.tenantId)) latest.set(s.tenantId, s);
  const measured = [...latest.values()];

  // Only live institutions count in "expiring soon".
  const ids = [...new Set(dueSubs.map((s) => s.tenantId))];
  const tenants = ids.length
    ? await Tenant.where((r) => r.id.in(ids))
        .where({ status: "active" })
        .all()
    : [];
  const name = new Map(tenants.map((t) => [t.id, t.name]));
  const activityIds = [
    ...new Set(log.flatMap((l) => (l.tenantId ? [l.tenantId] : []))),
  ];
  const activityTenants = activityIds.length
    ? await Tenant.where((r) => r.id.in(activityIds)).all()
    : [];
  const activityName = new Map(activityTenants.map((t) => [t.id, t.name]));

  return {
    institutions: {
      active: summary.active,
      total: total.n ?? 0,
    },
    summary,
    payments,
    usage: measured.length
      ? {
          students: measured.reduce((n, s) => n + s.studentsCount, 0),
          staffUsers: measured.reduce((n, s) => n + s.staffUsersCount, 0),
          storageBytes: measured.reduce(
            (n, s) => n + s.dbBytes + s.filesBytes,
            0,
          ),
          measured: measured.length,
        }
      : null,
    expiring: dueSubs
      .filter((s) => name.has(s.tenantId))
      .slice(0, DASHBOARD_LIST_SIZE)
      .map((s) => ({
        tenantId: s.tenantId,
        name: name.get(s.tenantId)!,
        validUntil: isoDay(s.validUntil),
        status: s.status,
        isTrial: s.isTrial,
      })),
    activity: log.map((l) => {
      const label = ACTIVITY_LABELS[l.action] ?? capitalize(humanize(l.action));
      const who = l.tenantId ? activityName.get(l.tenantId) : null;
      return {
        id: l.id,
        module: l.module,
        action: l.action,
        title: who ? `${label}: ${who}` : label,
        at: new Date(l.occurredAt).toISOString(),
      };
    }),
  };
};
