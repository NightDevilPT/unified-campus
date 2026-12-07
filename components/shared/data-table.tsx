"use client";

import { Columns3 } from "lucide-react";
import { useState, type ReactNode } from "react";
import ListPagination from "@/components/shared/list-pagination";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Pagination } from "@/lib/services/response/types";
import { cn } from "@/lib/utils";

// One column. `header` and `cell` can be any UI (text, badge, small chart, buttons...), and the
// class names style the header cell and the body cells of this column.
export type DataColumn<T> = {
  id: string; // stable key, also used by the column picker
  header: ReactNode;
  cell: (row: T) => ReactNode;
  label?: string; // name in the column picker when `header` is not plain text
  className?: string; // body cells, for example "text-right w-24"
  headerClassName?: string; // header cell; falls back to `className`
  hideable?: boolean; // false: always visible and not in the picker (default true)
  defaultHidden?: boolean; // hidden until the user switches it on
};

// What the table needs from a list: the shape `useApiResource` returns (a context's `list`).
export type DataTableSource<T> = {
  items: T[];
  pagination: Pagination | null;
  isLoading: boolean;
  isFailed: boolean;
  isEmpty: boolean;
  message: string | null;
  setPage(page: number): void; // the page buttons call the server through this
  setFilters(patch: { pageSize: number }): void; // so does rows per page
  refresh(): unknown;
};

type DataTableProps<T> = {
  columns: DataColumn<T>[];
  source: DataTableSource<T>;
  rowKey: (row: T) => string;
  noun: string; // "institutions": used in "Showing 1 to 25 of 60 institutions."
  filters?: ReactNode; // top left: tabs, selects
  search?: ReactNode; // top right, before the column picker
  empty?: ReactNode; // shown when the list has no row
  errorText?: string; // shown above "Try again" when the call failed and the server gave no message
  pageSizes?: number[];
};

const labelOf = <T,>(col: DataColumn<T>) =>
  col.label ?? (typeof col.header === "string" ? col.header : col.id);

// A table of server-side pages. It never slices rows itself: clicking a page or changing the page
// size asks the server (through `source`). The user can switch columns on and off.
//
//   <DataTable source={list} columns={columns} rowKey={(t) => t.id} noun="institutions"
//     filters={<Tabs />} search={<SearchInput />} empty={<NothingFound />} />
const DataTable = <T,>({
  columns,
  source,
  rowKey,
  noun,
  filters,
  search,
  empty,
  errorText = "The list could not be loaded.",
  pageSizes,
}: DataTableProps<T>) => {
  const [hidden, setHidden] = useState<string[]>(() =>
    columns.filter((c) => c.defaultHidden).map((c) => c.id),
  );
  const shown = columns.filter(
    (c) => c.hideable === false || !hidden.includes(c.id),
  );
  const pickable = columns.filter((c) => c.hideable !== false);
  const toggle = (id: string, on: boolean) =>
    setHidden((now) => (on ? now.filter((x) => x !== id) : [...now, id]));
  const { items, isLoading, isFailed, isEmpty, pagination } = source;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">{filters}</div>
        <div className="flex flex-wrap items-center gap-2">
          {search}
          {pickable.length > 0 && (
            <DropdownMenu>
              <DropdownMenuTrigger
                render={<Button variant="outline" className="h-9" />}
              >
                <Columns3 data-icon="inline-start" />
                Columns
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-48">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>Show columns</DropdownMenuLabel>
                  {pickable.map((col) => {
                    const on = !hidden.includes(col.id);
                    return (
                      // The last visible column cannot be switched off, so the table never goes blank.
                      <DropdownMenuCheckboxItem
                        key={col.id}
                        checked={on}
                        disabled={on && shown.length === 1}
                        onCheckedChange={(v) => toggle(col.id, v)}
                      >
                        {labelOf(col)}
                      </DropdownMenuCheckboxItem>
                    );
                  })}
                </DropdownMenuGroup>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>

      {isLoading && items.length === 0 && (
        <Card className="gap-3 p-4">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-11" />
          ))}
        </Card>
      )}
      {isFailed && (
        <Card className="items-center gap-3 p-8 text-center">
          <p className="text-muted-foreground">{source.message ?? errorText}</p>
          <Button variant="outline" onClick={() => source.refresh()}>
            Try again
          </Button>
        </Card>
      )}
      {isEmpty && empty}
      {items.length > 0 && (
        <>
          <Card
            className={cn(
              "gap-0 overflow-x-auto py-0",
              isLoading && "opacity-60",
            )}
          >
            <Table>
              <TableHeader>
                <TableRow>
                  {shown.map((col, i) => (
                    <TableHead
                      key={col.id}
                      className={cn(
                        i === 0 && "px-4",
                        col.headerClassName ?? col.className,
                      )}
                    >
                      {col.header}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((row) => (
                  <TableRow key={rowKey(row)}>
                    {shown.map((col, i) => (
                      <TableCell
                        key={col.id}
                        className={cn(i === 0 && "px-4", col.className)}
                      >
                        {col.cell(row)}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
          {pagination && (
            <ListPagination
              pagination={pagination}
              noun={noun}
              pageSizes={pageSizes}
              onPage={(page) => source.setPage(page)}
              onPageSize={(pageSize) => source.setFilters({ pageSize })}
            />
          )}
        </>
      )}
    </div>
  );
};

export default DataTable;
