import { auditService } from "@/lib/services/audit/audit.service";
import { dbService } from "@/lib/services/db/db.service";
import type { AuditLogRow } from "./types";
import type { AuditLogListInput } from "./validation";

// One page of the platform audit log, newest first, with the institution name of each row.
// The stored before/after values are not sent: the sentence in `message` already says what changed.
export const listAuditLogs = async (
  { module, result, from, to, page, pageSize }: AuditLogListInput,
  viewerId: string,
) => {
  const { items, ...paging } = await auditService.list({
    module,
    result,
    from: from ? new Date(`${from}T00:00:00.000Z`) : undefined,
    to: to ? new Date(`${to}T23:59:59.999Z`) : undefined,
    page,
    pageSize,
    viewerId,
  });
  const ids = [
    ...new Set(items.flatMap((i) => (i.tenantId ? [i.tenantId] : []))),
  ];
  const tenants = ids.length
    ? await dbService
        .platform()
        .orm.public.Tenant.where((r) => r.id.in(ids))
        .all()
    : [];
  const name = new Map(tenants.map((t) => [t.id, t.name]));
  return {
    ...paging,
    items: items.map((i): AuditLogRow => ({
      id: i.id,
      occurredAt: new Date(i.occurredAt).toISOString(),
      module: i.module,
      action: i.action,
      result: i.result as AuditLogRow["result"],
      actorName: i.actorName,
      tenantId: i.tenantId,
      tenantName: i.tenantId ? (name.get(i.tenantId) ?? null) : null,
      message: i.message,
      ip: i.ip,
    })),
  };
};
