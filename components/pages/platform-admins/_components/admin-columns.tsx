import type { DataColumn } from "@/components/shared/data-table";
import { Badge } from "@/components/ui/badge";
import type { AdminStatus, AdminView } from "@/lib/platform-admins/types";
import { relativeDay } from "@/utils/date";
import { capitalize } from "@/utils/text";
import AdminActions from "./admin-actions";

const VARIANT = {
  active: "default",
  invited: "outline",
  disabled: "secondary",
} as const satisfies Record<AdminStatus, string>;

// Columns of the platform admins table (wireframe: Platform admins): Name, Email, Status, Last sign in, row menu.
const adminColumns: DataColumn<AdminView>[] = [
  {
    id: "name",
    header: "Name",
    hideable: false,
    cell: (a) => (
      <span className="font-medium">
        {a.fullName}
        {a.isSelf && <span className="text-muted-foreground"> (you)</span>}
      </span>
    ),
  },
  { id: "email", header: "Email", cell: (a) => a.email },
  {
    id: "status",
    header: "Status",
    cell: (a) => (
      <Badge variant={VARIANT[a.status]}>{capitalize(a.status)}</Badge>
    ),
  },
  {
    id: "lastSignIn",
    header: "Last sign in",
    cell: (a) =>
      a.lastSignInAt ? (
        relativeDay(a.lastSignInAt)
      ) : (
        <span className="text-muted-foreground">Never</span>
      ),
  },
  {
    id: "actions",
    header: "",
    hideable: false,
    className: "w-12 text-right",
    cell: (a) => <AdminActions admin={a} />,
  },
];

export default adminColumns;
