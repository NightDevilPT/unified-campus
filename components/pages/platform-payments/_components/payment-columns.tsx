import Link from "next/link";
import type { DataColumn } from "@/components/shared/data-table";
import PaymentStatusBadge from "@/components/shared/payment-status-badge";
import { methodLabel } from "@/components/shared/record-payment-dialog";
import { Button } from "@/components/ui/button";
import type { PlatformPaymentRow } from "@/lib/payments/types";
import { formatMoney } from "@/utils/currency";
import { formatDate } from "@/utils/date";

// Columns of the platform-wide payments table (wireframe: Subscriptions and payments). A pending
// payment can be verified here; View opens the payment page; edit and void are on the institution's page.
const paymentColumns = (
  onVerify: (row: PlatformPaymentRow) => void,
  verifying: boolean,
): DataColumn<PlatformPaymentRow>[] => [
  {
    id: "institution",
    header: "Institution",
    hideable: false,
    cell: (p) => (
      <Link
        href={`/platform/institutions/${p.tenantId}?tab=payments`}
        className="font-semibold hover:underline"
      >
        {p.tenantName}
      </Link>
    ),
  },
  { id: "paidOn", header: "Paid on", cell: (p) => formatDate(p.paidOn) },
  {
    id: "amount",
    header: "Amount",
    hideable: false,
    cell: (p) => (
      <span className="font-semibold">{formatMoney(p.amount, p.currency)}</span>
    ),
  },
  {
    id: "period",
    header: "Covers",
    defaultHidden: true,
    cell: (p) => `${formatDate(p.periodFrom)} to ${formatDate(p.periodTo)}`,
  },
  {
    id: "method",
    header: "Method",
    cell: (p) => methodLabel(p.method),
  },
  { id: "reference", header: "Reference", cell: (p) => p.referenceNo ?? "-" },
  {
    id: "status",
    header: "Status",
    hideable: false,
    cell: (p) => <PaymentStatusBadge status={p.status} />,
  },
  {
    id: "actions",
    header: "",
    hideable: false,
    className: "w-32 text-right",
    cell: (p) => (
      <div className="flex items-center justify-end gap-1">
        {p.status === "pending" && (
          <Button
            variant="link"
            size="sm"
            disabled={verifying}
            onClick={() => onVerify(p)}
          >
            Verify
          </Button>
        )}
        <Link
          href={`/platform/payments/${p.id}`}
          className="text-primary underline-offset-4 hover:underline"
        >
          View
        </Link>
      </div>
    ),
  },
];

export default paymentColumns;
