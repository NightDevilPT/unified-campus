import Link from "next/link";
import type { DataColumn } from "@/components/shared/data-table";
import DbHealthBadge from "@/components/shared/db-health-badge";
import type { DatabaseListItem } from "@/lib/databases/types";
import { formatDateTime } from "@/utils/date";
import { formatBytes } from "@/utils/file";

const bytes = (value: number | null) =>
  value === null ? (
    <span className="text-muted-foreground">Not measured</span>
  ) : (
    formatBytes(value)
  );

// Columns of the database list (wireframe: Database configuration). The migration version stays "-" until the
// institution's own tables exist.
const databaseColumns: DataColumn<DatabaseListItem>[] = [
  {
    id: "institution",
    header: "Institution",
    hideable: false,
    cell: (d) => (
      <Link
        href={`/platform/databases/${d.tenantId}`}
        className="font-semibold hover:underline"
      >
        {d.name}
      </Link>
    ),
  },
  { id: "host", header: "Host", cell: (d) => d.host ?? "-" },
  { id: "db", header: "Database size", cell: (d) => bytes(d.dbBytes) },
  { id: "files", header: "Files", cell: (d) => bytes(d.filesBytes) },
  {
    id: "measured",
    header: "Measured",
    className: "whitespace-nowrap",
    cell: (d) => (d.measuredAt ? formatDateTime(d.measuredAt) : "-"),
  },
  {
    id: "migration",
    header: "Migration",
    defaultHidden: true,
    cell: (d) => d.migrationVersion ?? "-",
  },
  {
    id: "health",
    header: "Health",
    hideable: false,
    cell: (d) => <DbHealthBadge health={d.health} />,
  },
];

export default databaseColumns;
