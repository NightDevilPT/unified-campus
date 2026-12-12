import { Badge } from "@/components/ui/badge";
import type { TenantStatus } from "@/lib/tenants/types";
import { capitalize } from "@/utils/text";

// Look of each status, as in wireframe B2: default is live, outline is not live yet.
const VARIANT = {
  active: "default",
  suspended: "secondary",
  archived: "secondary",
  draft: "outline",
  provisioning: "outline",
} as const;

// The status of an institution as a badge: used in the list and on the detail page.
const InstitutionStatusBadge = ({ status }: { status: TenantStatus }) => (
  <Badge variant={VARIANT[status]}>{capitalize(status)}</Badge>
);

export default InstitutionStatusBadge;
