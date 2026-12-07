"use client";

import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Pagination as PageInfo } from "@/lib/services/response/types";

type ListPaginationProps = {
  pagination: PageInfo;
  noun: string; // "institutions", "admins"...
  onPage: (page: number) => void;
  onPageSize: (pageSize: number) => void;
  pageSizes?: number[];
};

// Page numbers to show: first, last and two around the current one, with gaps as null.
const pagesOf = ({ current, totalPage }: PageInfo) => {
  const wanted = [...new Set([1, current - 1, current, current + 1, totalPage])]
    .filter((n) => n >= 1 && n <= totalPage)
    .sort((a, b) => a - b);
  return wanted.flatMap((n, i) =>
    i > 0 && n - wanted[i - 1] > 1 ? [null, n] : [n],
  );
};

// "Showing 1 to 25 of 60 institutions", the pages, and rows per page (wireframe B2 footer).
const ListPagination = ({
  pagination,
  noun,
  onPage,
  onPageSize,
  pageSizes = [10, 25, 50, 100],
}: ListPaginationProps) => {
  const { current, pageSize, total, hasNext, hasPrevious } = pagination;
  const from = total === 0 ? 0 : (current - 1) * pageSize + 1;
  const to = Math.min(current * pageSize, total);
  const go =
    (page: number, enabled = true) =>
    (e: React.MouseEvent) => {
      e.preventDefault();
      if (enabled) onPage(page);
    };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <p className="flex-1 basis-52 text-[13px] text-muted-foreground">
        Showing {from} to {to} of {total} {noun}.
      </p>
      <Pagination className="mx-0 w-auto">
        <PaginationContent>
          <PaginationItem>
            <PaginationPrevious
              href="#"
              aria-disabled={!hasPrevious}
              className={hasPrevious ? "" : "pointer-events-none opacity-50"}
              onClick={go(current - 1, hasPrevious)}
            />
          </PaginationItem>
          {pagesOf(pagination).map((n, i) => (
            <PaginationItem key={n ?? `gap-${i}`}>
              {n === null ? (
                <span className="px-2 text-muted-foreground">...</span>
              ) : (
                <PaginationLink
                  href="#"
                  isActive={n === current}
                  onClick={go(n)}
                >
                  {n}
                </PaginationLink>
              )}
            </PaginationItem>
          ))}
          <PaginationItem>
            <PaginationNext
              href="#"
              aria-disabled={!hasNext}
              className={hasNext ? "" : "pointer-events-none opacity-50"}
              onClick={go(current + 1, hasNext)}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
      <div className="flex flex-1 basis-52 items-center justify-end gap-2.5 font-semibold">
        Rows per page
        <Select
          value={String(pageSize)}
          onValueChange={(v) => onPageSize(Number(v))}
        >
          <SelectTrigger className="w-21">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {pageSizes.map((n) => (
              <SelectItem key={n} value={String(n)}>
                {n}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
};

export default ListPagination;
