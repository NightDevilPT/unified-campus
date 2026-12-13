import { Badge } from "@/components/ui/badge";
import type { PaymentStatus } from "@/lib/payments/types";
import { capitalize } from "@/utils/text";

const VARIANT = {
  verified: "default",
  pending: "outline",
  void: "secondary",
} as const;

// The status of a payment as a badge: used in every payment list and on the payment page.
const PaymentStatusBadge = ({
  status,
  className,
}: {
  status: PaymentStatus;
  className?: string;
}) => (
  <Badge variant={VARIANT[status]} className={className}>
    {capitalize(status)}
  </Badge>
);

export default PaymentStatusBadge;
