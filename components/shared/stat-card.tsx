import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

type StatCardProps = {
  label: string;
  value: string | number | null | undefined; // null or undefined: a skeleton shows while it loads
  note: string;
  icon: LucideIcon;
};

// One number with a label and a short note (wireframe: the cards above a list or on the dashboard).
const StatCard = ({ label, value, note, icon: Icon }: StatCardProps) => (
  <Card size="sm" className="flex-1 basis-50">
    <CardContent>
      <div className="flex justify-between text-[13px] text-muted-foreground">
        {label}
        <Icon className="size-4" />
      </div>
      {value == null ? (
        <Skeleton className="mt-2 h-8 w-16" />
      ) : (
        <div className="mt-1.5 text-3xl font-bold">{value}</div>
      )}
      <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>
    </CardContent>
  </Card>
);

export default StatCard;
