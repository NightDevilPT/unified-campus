"use client";

import SearchSelect, {
  type SearchOption,
} from "@/components/shared/search-select";
import { api } from "@/lib/services/api/api.service";
import type { TenantListItem, TenantStatus } from "@/lib/tenants/types";

type InstitutionSelectProps = {
  id?: string;
  value: SearchOption | null; // `value` is the institution id, `label` its name
  onChange: (option: SearchOption | null) => void;
  statuses: TenantStatus[]; // which institutions can be picked, for example ["active", "suspended"]
  emptyText?: string;
};

// Pick one institution by typing its name: the server searches (one call per status, merged by name).
// Used wherever a screen needs "for which institution?".
//
//   <InstitutionSelect value={picked} onChange={setPicked} statuses={["active", "suspended"]} />
const InstitutionSelect = ({
  id,
  value,
  onChange,
  statuses,
  emptyText = "No institution found",
}: InstitutionSelectProps) => {
  const search = async (query: string, signal: AbortSignal) => {
    const answers = await Promise.all(
      statuses.map((status) =>
        api.list<TenantListItem>("/api/platform/tenants", {
          params: { search: query, status, pageSize: 20 },
          signal,
        }),
      ),
    );
    return answers
      .flatMap((a) => (a.success ? a.data : []))
      .map((t) => ({ value: t.id, label: t.name }))
      .sort((a, b) => a.label.localeCompare(b.label))
      .slice(0, 20);
  };

  return (
    <SearchSelect
      id={id}
      value={value}
      onChange={onChange}
      search={search}
      placeholder="Search institutions"
      emptyText={emptyText}
    />
  );
};

export default InstitutionSelect;
