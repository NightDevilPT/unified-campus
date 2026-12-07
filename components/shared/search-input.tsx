"use client";

import { Search } from "lucide-react";
import { useEffect, useRef, type ComponentProps } from "react";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

// The search box of the app: Ctrl K (or Cmd K) focuses it. Each page sets its own placeholder.
const SearchInput = ({ className, placeholder = "Search", ...props }: ComponentProps<"input">) => {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        ref.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <InputGroup className={cn("h-9 w-70 max-w-full", className)}>
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput ref={ref} type="search" placeholder={placeholder} aria-label={placeholder} {...props} />
      <InputGroupAddon align="inline-end">
        <kbd className="rounded border px-1.5 text-[11px]">Ctrl K</kbd>
      </InputGroupAddon>
    </InputGroup>
  );
};

export default SearchInput;
