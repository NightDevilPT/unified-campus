import { Badge } from "@/components/ui/badge";
import type { DbHealth } from "@/lib/databases/types";
import { capitalize } from "@/utils/text";

const VARIANT = {
  connected: "default",
  unreachable: "destructive",
  unknown: "outline",
} as const;

// The health of an institution's database as a badge: connected is good, unreachable needs attention.
const DbHealthBadge = ({ health }: { health: DbHealth }) => (
  <Badge variant={VARIANT[health]}>{capitalize(health)}</Badge>
);

export default DbHealthBadge;
