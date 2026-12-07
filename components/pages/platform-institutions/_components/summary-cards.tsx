import {
  Building2,
  CalendarDays,
  CircleSlash,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { TenantSummary } from "@/lib/tenants/types";

type SummaryCardsProps = { summary: TenantSummary | null };

const CARDS: {
  key: keyof TenantSummary;
  label: string;
  note: string;
  icon: LucideIcon;
}[] = [
  {
    key: "active",
    label: "Active institutions",
    note: "Status Active",
    icon: Building2,
  },
  {
    key: "onTrial",
    label: "On trial",
    note: "Trial end dates set",
    icon: CalendarDays,
  },
  {
    key: "expiringSoon",
    label: "Expiring soon",
    note: "Renewal needed",
    icon: TriangleAlert,
  },
  {
    key: "paused",
    label: "Expired or suspended",
    note: "Service paused",
    icon: CircleSlash,
  },
];

// The four numbers above the list; skeletons while they load.
const SummaryCards = ({ summary }: SummaryCardsProps) => (
  <div className="flex flex-wrap gap-4">
    {CARDS.map(({ key, label, note, icon: Icon }) => (
      <Card key={key} size="sm" className="flex-1 basis-50">
        <CardContent>
          <div className="flex justify-between text-[13px] text-muted-foreground">
            {label}
            <Icon className="size-4" />
          </div>
          {summary ? (
            <div className="mt-1.5 text-3xl font-bold">{summary[key]}</div>
          ) : (
            <Skeleton className="mt-2 h-8 w-12" />
          )}
          <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>
        </CardContent>
      </Card>
    ))}
  </div>
);

export default SummaryCards;
