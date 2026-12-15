import Link from "next/link";
import InstitutionActions from "@/components/shared/institution-actions";
import InstitutionAvatar from "@/components/shared/institution-avatar";
import InstitutionStatusBadge from "@/components/shared/institution-status-badge";
import { Badge } from "@/components/ui/badge";
import type { DataColumn } from "@/components/shared/data-table";
import type { TenantListItem } from "@/lib/tenants/types";
import { formatDate } from "@/utils/date";
import { capitalize } from "@/utils/text";

type Variant = "default" | "secondary" | "destructive" | "outline";

// Badge look for subscription and database, as in wireframe B2: default is good, red is a problem.
const SUBSCRIPTION: Record<string, Variant> = {
  active: "default",
  trial: "outline",
  expired: "destructive",
  suspended: "secondary",
  cancelled: "secondary",
};
// Payment of the institution: paid is good, pending waits for a check, unpaid is a gap.
const PAYMENT: Record<string, Variant> = {
  paid: "default",
  pending: "outline",
  unpaid: "secondary",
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
        <InstitutionAvatar
          type={t.institutionType}
          src={t.logoUrl}
          alt={`${t.name} logo`}
        />
        <div>
          <Link
            // a draft opens the setup where the user stopped; any other institution opens its detail page
            href={`/platform/institutions/${t.id}${t.status === "draft" ? "/setup" : ""}`}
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
    cell: (t) => <InstitutionStatusBadge status={t.status} />,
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
    id: "payment",
    header: "Payment",
    cell: (t) => (
      <Badge variant={PAYMENT[t.payment]}>{capitalize(t.payment)}</Badge>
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
  {
    id: "actions",
    header: "",
    hideable: false,
    className: "w-10 text-right",
    cell: (t) => <InstitutionActions tenant={t} />,
  },
];

export default institutionColumns;
