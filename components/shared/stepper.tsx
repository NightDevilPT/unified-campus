"use client";

import { Check } from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

type StepperProps = {
  steps: string[]; // the names, in order
  current: number; // index of the step on screen
  reached: number; // index of the furthest step the user may open (the saved progress)
  onSelect: (index: number) => void;
};

// The steps of a wizard (wireframes B4 to B6), built on the shadcn tabs: one tab per step. A step
// before the current one shows a check; the user may open any step up to `reached`, never one beyond
// it. The look is set here (classes below), the tabs component itself is not changed.
const Stepper = ({ steps, current, reached, onSelect }: StepperProps) => (
  <Tabs
    value={String(current)}
    onValueChange={(value) => onSelect(Number(value))}
  >
    <TabsList
      variant="line"
      className="w-full gap-3 p-0 group-data-horizontal/tabs:h-auto"
    >
      {steps.map((label, i) => (
        <TabsTrigger
          key={label}
          value={String(i)}
          disabled={i > reached}
          className="h-auto min-w-45 justify-start rounded-none p-0 text-left text-sm after:hidden disabled:opacity-100"
        >
          <span
            className={cn(
              "flex w-full items-center gap-2.5 border-b-2 pb-3",
              i <= current ? "border-primary" : "border-border",
            )}
          >
            <span
              className={cn(
                "flex size-6 items-center justify-center rounded-full border text-xs font-bold",
                i <= current
                  ? "border-primary bg-primary text-primary-foreground"
                  : "text-muted-foreground",
              )}
            >
              {i < current ? <Check className="size-3.5" /> : i + 1}
            </span>
            <span
              className={cn(
                i === current
                  ? "font-bold text-foreground"
                  : "text-muted-foreground",
              )}
            >
              {label}
            </span>
          </span>
        </TabsTrigger>
      ))}
    </TabsList>
  </Tabs>
);

export default Stepper;
