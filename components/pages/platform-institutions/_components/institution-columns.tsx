import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { DataColumn } from "@/components/shared/data-table";
import type { TenantListItem } from "@/lib/tenants/types";
import { formatDate } from "@/utils/date";
import { capitalize, initials } from "@/utils/text";

type Variant = "default" | "secondary" | "destructive" | "outline";

// Badge look per value, as in wireframe B2: default is good, red is a problem.
const STATUS: Record<string, Variant> = {
  active: "default",
  suspended: "secondary",
  archived: "secondary",
  draft: "outline",
  provisioning: "outline",
};
const SUBSCRIPTION: Record<string, Variant> = {
  active: "default",
  trial: "outline",
  expired: "destructive",
  suspended: "secondary",
  cancelled: "secondary",
};
const DATABASE: Record<string, Variant> = {
  connected: "default",
  unreachable: "destructive",
  unknown: "outline",
};

// Columns of the institutions table (wireframe B2). Each cell is its own small piece of UI.
const institutionColumns: DataColumn<TenantListItem>[] = [
  {
    id: "institution",
    header: "Institution",
    hideable: false,
    cell: (t) => (
      <div className="flex items-center gap-3">
        <div className="flex size-8 items-center justify-center rounded-lg bg-muted text-xs font-bold">
          {initials(t.name)}
        </div>
        <div>
          <Link
            href={`/platform/institutions/${t.id}`}
            className="font-semibold hover:underline"
          >
            {t.name}
          </Link>
          <div className="text-xs text-muted-foreground">/tenant/{t.slug}</div>
        </div>
      </div>
    ),
  },
  {
    id: "type",
    header: "Type",
    defaultHidden: true,
    cell: (t) => capitalize(t.institutionType),
  },
  {
    id: "status",
    header: "Status",
    cell: (t) => (
      <Badge variant={STATUS[t.status]}>{capitalize(t.status)}</Badge>
    ),
  },
  {
    id: "subscription",
    header: "Subscription",
    cell: ({ subscription: s }) =>
      s ? (
        <Badge variant={SUBSCRIPTION[s.isTrial ? "trial" : s.status]}>
          {s.isTrial ? "Trial" : capitalize(s.status)}
        </Badge>
      ) : (
        "-"
      ),
  },
  {
    id: "validUntil",
    header: "Valid until",
    cell: (t) => formatDate(t.subscription?.validUntil),
  },
  {
    id: "modules",
    header: "Modules",
    cell: (t) => `${t.modulesEnabled} enabled`,
  },
  {
    id: "database",
    header: "Database",
    cell: (t) =>
      t.databaseHealth ? (
        <Badge variant={DATABASE[t.databaseHealth]}>
          {capitalize(t.databaseHealth)}
        </Badge>
      ) : (
        "-"
      ),
  },
];

export default institutionColumns;
