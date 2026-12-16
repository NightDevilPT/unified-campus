"use client";

import { ScrollText, SearchX } from "lucide-react";
import PageHeader from "@/components/layout/page-header";
import DatePicker from "@/components/shared/date-picker";
import DataTable from "@/components/shared/data-table";
import StatusPage from "@/components/shared/status-page";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApiResource, type ListFilters } from "@/hooks/use-api";
import type { AuditLogRow } from "@/lib/audit-logs/types";
import { AUDIT_MODULES } from "@/lib/audit-logs/types";
import { api } from "@/lib/services/api/api.service";
import { capitalize } from "@/utils/text";
import auditColumns from "./_components/audit-columns";

type AuditFilters = ListFilters & {
  module: string;
  result: string;
  from: string;
  to: string;
};
const FILTERS: AuditFilters = {
  page: 1,
  pageSize: 20,
  module: "",
  result: "",
  from: "",
  to: "",
};

const ALL = "all"; // the select cannot hold an empty value
const MODULES = [
  { value: ALL, label: "All areas" },
  ...AUDIT_MODULES.map((m) => ({ value: m, label: capitalize(m) })),
];
const RESULTS = [
  { value: ALL, label: "Any result" },
  { value: "success", label: "Success" },
  { value: "failed", label: "Failed" },
];

// Who changed what on the platform (wireframe: Audit log). Read only.
const PlatformAuditLogPage = () => {
  const list = useApiResource<AuditLogRow, AuditFilters>({
    filters: FILTERS,
    list: (filters, signal) =>
      api.list<AuditLogRow>("/api/platform/audit-logs", {
        params: filters,
        signal,
      }),
  });
  const { filters, setFilters } = list;

  return (
    <>
      <PageHeader
        title="Audit log"
        description="Who changed what on the platform."
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <DataTable
          source={list}
          columns={auditColumns}
          rowKey={(r) => String(r.id)}
          noun="entries"
          errorText="The audit log could not be loaded."
          filters={
            <>
              <Select
                value={filters.module || ALL}
                onValueChange={(v) =>
                  setFilters({ module: !v || v === ALL ? "" : v })
                }
                items={MODULES}
              >
                <SelectTrigger aria-label="Area" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {MODULES.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Select
                value={filters.result || ALL}
                onValueChange={(v) =>
                  setFilters({ result: !v || v === ALL ? "" : v })
                }
                items={RESULTS}
              >
                <SelectTrigger aria-label="Result" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {RESULTS.map((m) => (
                    <SelectItem key={m.value} value={m.value}>
                      {m.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <DatePicker
                aria-label="From"
                placeholder="From"
                className="w-40"
                clearable
                value={filters.from}
                max={filters.to || undefined}
                onChange={(v) => setFilters({ from: v })}
              />
              <DatePicker
                aria-label="To"
                placeholder="To"
                className="w-40"
                clearable
                value={filters.to}
                min={filters.from || undefined}
                onChange={(v) => setFilters({ to: v })}
              />
            </>
          }
          empty={
            <StatusPage
              className="min-h-110 p-0"
              icon={list.isFiltered ? <SearchX /> : <ScrollText />}
              code={list.isFiltered ? "NO RESULTS" : "NOTHING YET"}
              title={list.isFiltered ? "No entries found" : "The log is empty"}
              description={
                list.isFiltered
                  ? "Nothing matches your filters."
                  : "Changes made on the platform are recorded here."
              }
              actions={
                list.isFiltered ? (
                  <Button onClick={list.resetFilters}>Clear filters</Button>
                ) : null
              }
            />
          }
        />
      </div>
    </>
  );
};

export default PlatformAuditLogPage;
