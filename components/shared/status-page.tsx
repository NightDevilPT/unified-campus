import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

type StatusPageProps = {
  icon: ReactNode;
  code: string;
  title: string;
  description: string;
  actions: ReactNode;
  footer?: string;
  className?: string; // for example `min-h-0 flex-1` to fill a page inside the app layout
};

// Shared layout for 404 / 403 / 500 pages.
const StatusPage = ({
  icon,
  code,
  title,
  description,
  actions,
  footer,
  className,
}: StatusPageProps) => (
  <main className={cn("flex min-h-screen items-center justify-center p-6", className)}>
    <Empty className="border-0">
      <EmptyHeader>
        <EmptyMedia
          variant="icon"
          className="size-14 rounded-xl [&_svg:not([class*='size-'])]:size-6"
        >
          {icon}
        </EmptyMedia>
        <span className="text-xs font-bold tracking-widest text-muted-foreground">
          {code}
        </span>
        <EmptyTitle className="text-2xl font-bold">{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      <EmptyContent className="flex-row justify-center">{actions}</EmptyContent>
      {footer && <p className="text-xs text-muted-foreground">{footer}</p>}
    </Empty>
  </main>
);

export default StatusPage;
