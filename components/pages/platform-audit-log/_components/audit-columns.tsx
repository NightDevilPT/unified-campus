import Link from "next/link";
import type { DataColumn } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import type { AuditLogRow } from "@/lib/audit-logs/types";
import { formatDateTime } from "@/utils/date";
import { capitalize, humanize } from "@/utils/text";

// Columns of the audit log table (wireframe: Audit log): When, Who, Action, Target, Details.
const auditColumns: DataColumn<AuditLogRow>[] = [
  {
    id: "when",
    header: "When",
    hideable: false,
    className: "whitespace-nowrap",
    cell: (r) => formatDateTime(r.occurredAt),
  },
  {
    id: "who",
    header: "Who",
    cell: (r) =>
      r.actorName ?? <span className="text-muted-foreground">System</span>,
  },
  {
    id: "action",
    header: "Action",
    hideable: false,
    cell: (r) => (
      <div className="flex items-center gap-2">
        <span className="whitespace-nowrap">
          {capitalize(humanize(r.action))}
        </span>
        {r.result === "failed" && <Badge variant="destructive">Failed</Badge>}
      </div>
    ),
  },
  {
    id: "target",
    header: "Target",
    cell: (r) =>
      r.tenantId && r.tenantName ? (
        <Link
          href={`/platform/institutions/${r.tenantId}`}
          className="font-medium hover:underline"
        >
          {r.tenantName}
        </Link>
      ) : (
        "-"
      ),
  },
  {
    id: "details",
    header: "Details",
    hideable: false,
    className: "max-w-md whitespace-normal text-muted-foreground",
    cell: (r) => r.message,
  },
  {
    id: "ip",
    header: "IP address",
    defaultHidden: true,
    cell: (r) => r.ip ?? "-",
  },
];

export default auditColumns;
