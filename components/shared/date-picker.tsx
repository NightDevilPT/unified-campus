"use client";

import { CalendarIcon, ChevronDownIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { formatDate, parseDay, toDay } from "@/utils/date";

// The calendar's year list always includes the picked day, even a very old or far one.
const earliest = (a: Date | undefined, b: Date) => (a && a < b ? a : b);
const latest = (a: Date | undefined, b: Date) => (a && a > b ? a : b);

type DatePickerProps = {
  id?: string;
  name?: string; // accepted so `{...control}` of FormField can be spread; the value lives in the form state
  value: string; // "YYYY-MM-DD", or "" for no date
  onChange: (value: string) => void; // "YYYY-MM-DD", or "" when cleared
  min?: string; // earliest day that can be picked ("YYYY-MM-DD")
  max?: string; // latest day that can be picked
  placeholder?: string;
  clearable?: boolean; // shows a Clear button (for optional dates)
  disabled?: boolean;
  className?: string;
  "aria-label"?: string;
  "aria-invalid"?: boolean;
};

// The date field of every form: a button that opens a calendar. Its value is the same "YYYY-MM-DD" text the
// forms and APIs use, so it drops in where `<Input type="date">` was.
//
//   <FormField name="paidOn" label="Paid on" error={save.error}>
//     {(c) => <DatePicker {...c} value={paidOn} onChange={setPaidOn} max="2027-03-31" />}
//   </FormField>
const DatePicker = ({
  id,
  value,
  onChange,
  min,
  max,
  placeholder = "Pick a date",
  clearable,
  disabled,
  className,
  "aria-label": label,
  "aria-invalid": invalid,
}: DatePickerProps) => {
  const [open, setOpen] = useState(false);
  const selected = parseDay(value);
  const from = parseDay(min);
  const to = parseDay(max);
  const year = new Date().getFullYear();

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        render={
          <Button
            id={id}
            type="button"
            variant="outline"
            disabled={disabled}
            aria-label={label}
            aria-invalid={invalid}
            data-empty={!selected}
            className={cn(
              "w-full justify-between text-left font-normal data-[empty=true]:text-muted-foreground",
              className,
            )}
          />
        }
      >
        <span className="flex items-center gap-2">
          <CalendarIcon className="size-4" />
          {selected ? formatDate(value) : placeholder}
        </span>
        <ChevronDownIcon data-icon="inline-end" />
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          captionLayout="dropdown"
          selected={selected}
          defaultMonth={selected ?? from ?? to}
          startMonth={from ?? earliest(selected, new Date(year - 10, 0))}
          endMonth={to ?? latest(selected, new Date(year + 15, 11))}
          disabled={[
            ...(from ? [{ before: from }] : []),
            ...(to ? [{ after: to }] : []),
          ]}
          onSelect={(day) => {
            if (!day) return; // a second click on the picked day keeps it
            onChange(toDay(day));
            setOpen(false);
          }}
        />
        {clearable && selected && (
          <div className="border-t p-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="w-full"
              onClick={() => {
                onChange("");
                setOpen(false);
              }}
            >
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
};

export default DatePicker;
