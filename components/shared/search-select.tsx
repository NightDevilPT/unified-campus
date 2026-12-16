"use client";

import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";

export type SearchOption = { value: string; label: string };

type SearchSelectProps = {
  id?: string;
  value: SearchOption | null;
  onChange: (option: SearchOption | null) => void;
  // Called with the typed text after the user stops typing (never with empty text). Answer the options to show.
  search: (query: string, signal: AbortSignal) => Promise<SearchOption[]>;
  placeholder?: string;
  emptyText?: string; // when a search found nothing
  hintText?: string; // before anything is typed
  debounceMs?: number; // wait after the last key before searching (default 300)
  "aria-invalid"?: boolean;
};

// An autocomplete: the user types, `search` runs on the server after a short pause, and the answer is the list.
// Nothing is searched while the box is empty.
//
//   <SearchSelect value={picked} onChange={setPicked} search={(q, signal) => findInstitutions(q, signal)} />
const SearchSelect = ({
  id,
  value,
  onChange,
  search,
  placeholder = "Search",
  emptyText = "No results",
  hintText = "Type to search",
  debounceMs = 300,
  "aria-invalid": invalid,
}: SearchSelectProps) => {
  const [options, setOptions] = useState<SearchOption[]>([]);
  const [text, setText] = useState(value?.label ?? "");
  const [query, setQuery] = useState(""); // the text the list is searched with
  const [loading, setLoading] = useState(false);
  const searchRef = useRef(search);
  useEffect(() => {
    searchRef.current = search;
  });

  // A search waits for a pause in typing; a newer search cancels the older.
  useEffect(() => {
    const controller = new AbortController();
    if (!query) return; // nothing typed: nothing to search
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const found = await searchRef.current(query, controller.signal);
        if (!controller.signal.aborted) setOptions(found);
      } catch {
        if (!controller.signal.aborted) setOptions([]);
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, debounceMs);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, debounceMs]);

  // The picked option stays in the list even when the search no longer returns it.
  const items =
    query && value && !options.some((o) => o.value === value.value)
      ? [value, ...options]
      : options;

  return (
    <Combobox<SearchOption>
      items={loading ? [] : items} // while searching only the loading text shows, never the old results
      value={value}
      onValueChange={(next) => onChange(next)}
      inputValue={text}
      onInputValueChange={(next, details) => {
        setText(next);
        if (
          details.reason === "input-change" ||
          details.reason === "input-clear"
        ) {
          setQuery(next.trim());
          setLoading(next.trim() !== "");
          if (!next.trim()) setOptions([]); // shown at once, also during the pause before the search
        }
      }}
      onOpenChange={(open) => {
        if (open) return;
        setText(value?.label ?? ""); // leaving without a pick shows the picked name again
        setQuery("");
        setOptions([]);
        setLoading(false);
      }}
      filter={null}
      itemToStringLabel={(o) => o.label}
      isItemEqualToValue={(a, b) => a.value === b.value}
    >
      <ComboboxInput
        id={id}
        placeholder={placeholder}
        aria-invalid={invalid}
        showClear={!!value}
      />
      <ComboboxContent>
        <ComboboxEmpty>
          {loading ? (
            <span className="flex items-center gap-2">
              <LoaderCircle className="size-4 animate-spin" />
              Searching...
            </span>
          ) : query ? (
            emptyText
          ) : (
            hintText
          )}
        </ComboboxEmpty>
        <ComboboxList>
          {(o: SearchOption) => (
            <ComboboxItem key={o.value} value={o}>
              {o.label}
            </ComboboxItem>
          )}
        </ComboboxList>
      </ComboboxContent>
    </Combobox>
  );
};

export default SearchSelect;
