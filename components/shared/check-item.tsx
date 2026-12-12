import { CircleAlert, CircleCheck } from "lucide-react";
import type { ReactNode } from "react";

// One line of a checklist: a green tick when done, a red warning when not.
const CheckItem = ({
  done,
  children,
}: {
  done: boolean;
  children: ReactNode;
}) => (
  <div className="flex items-center gap-2 text-muted-foreground">
    {done ? (
      <CircleCheck className="size-4 text-primary" />
    ) : (
      <CircleAlert className="size-4 text-destructive" />
    )}
    {children}
  </div>
);

export default CheckItem;
