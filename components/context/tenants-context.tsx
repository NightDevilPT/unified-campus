"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useApi, useApiResource, type ListFilters } from "@/hooks/use-api";
import { api } from "@/lib/services/api/api.service";
import type { TenantListItem, TenantSummary } from "@/lib/tenants/types";

// Institutions for the Super Admin pages: the list with its filters and page, and the four summary
// numbers. Mounted in `app/platform/(app)/institutions/layout.tsx`. Create, edit and status change
// come with the wizard and the detail pages: add them as `actions` of `list`.
//
//   const { list, summary } = useTenants();
//   list.items, list.pagination, list.isLoading, list.setFilters({ status: "active" }), list.setPage(2)
//   summary.data?.active

const TENANTS = "/api/platform/tenants";

type TenantFilters = ListFilters & { search: string; status: string };
export const TENANT_FILTERS: TenantFilters = {
  page: 1,
  pageSize: 25,
  search: "",
  status: "",
};

const useTenantsState = () => {
  const list = useApiResource<TenantListItem, TenantFilters>({
    filters: TENANT_FILTERS,
    list: (filters, signal) =>
      api.list<TenantListItem>(TENANTS, { params: filters, signal }),
  });
  const summary = useApi(
    (_: void, signal) =>
      api.get<TenantSummary>(`${TENANTS}/summary`, { signal }),
    { immediate: true },
  );

  // Reload both after a change somewhere else (the "Try again" button, or after an action).
  const { refresh } = list;
  const { run } = summary;
  const reload = useCallback(() => {
    void refresh();
    void run();
  }, [refresh, run]);

  return { list, summary, reload };
};

type TenantsValue = ReturnType<typeof useTenantsState>;

const TenantsContext = createContext<TenantsValue | null>(null);

const TenantsProvider = ({ children }: { children: ReactNode }) => (
  <TenantsContext.Provider value={useTenantsState()}>
    {children}
  </TenantsContext.Provider>
);

export const useTenants = () => {
  const value = useContext(TenantsContext);
  if (!value) throw new Error("useTenants must be used inside TenantsProvider");
  return value;
};

export default TenantsProvider;
