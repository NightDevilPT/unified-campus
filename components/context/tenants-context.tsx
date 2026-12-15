"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useApi, useApiResource, type ListFilters } from "@/hooks/use-api";
import { api } from "@/lib/services/api/api.service";
import type {
  ConnectionResult,
  TenantDraft,
  TenantListItem,
  TenantModulesSetup,
  TenantOverview,
  TenantSummary,
} from "@/lib/tenants/types";
import type {
  ActivateTenantBody,
  CreateTenantBody,
  SaveModulesBody,
  TenantStatusBody,
  UpdateTenantBody,
} from "@/lib/tenants/validation";

// Institutions for the Super Admin pages: the list with its filters and page, and the four summary
// numbers, and the setup wizard (create or edit a draft, load it again to resume, check a slug, test a
// database URL). Mounted in `app/platform/(app)/institutions/layout.tsx`. Status change comes with the
// detail pages: add it as an action of `list`.
//
//   const { list, summary, draft, checkSlug, testConnection } = useTenants();
//   list.items, list.pagination, list.isLoading, list.setFilters({ status: "active" }), list.setPage(2)
//   list.actions.create.run(body)  ->  the saved TenantDraft (the list and the cards reload)
//   draft.run(id)  ->  draft.data (the wizard resumes from draft.data.wizardStep)

const TENANTS = "/api/platform/tenants";

type TenantFilters = ListFilters & { search: string; status: string };
export const TENANT_FILTERS: TenantFilters = {
  page: 1,
  pageSize: 10,
  search: "",
  status: "",
};

// The institution form is sent as multipart, so it can carry the logo file.
type WithLogo<B> = B & { logo?: File | null };
export const toForm = (
  body: { logo?: File | null } & Record<
    string,
    string | File | null | undefined
  >,
) => {
  const form = new FormData();
  for (const [name, value] of Object.entries(body)) {
    if (typeof value === "string") form.append(name, value);
    else if (value instanceof File) form.append(name, value); // the logo
  }
  return form;
};

// Writes of the setup wizard. The list reloads after each one.
const actions = {
  create: (body: WithLogo<CreateTenantBody>, signal: AbortSignal) =>
    api.post<TenantDraft>(TENANTS, toForm(body), { signal, idempotent: true }),
  update: (
    input: { id: string; body: WithLogo<UpdateTenantBody> },
    signal: AbortSignal,
  ) =>
    api.patch<TenantDraft>(`${TENANTS}/${input.id}`, toForm(input.body), {
      signal,
    }),
  // Suspend an active institution (with a reason) or resume a suspended one.
  setStatus: (
    input: { id: string; body: TenantStatusBody },
    signal: AbortSignal,
  ) =>
    api.post<{ id: string; status: "active" | "suspended" }>(
      `${TENANTS}/${input.id}/status`,
      input.body,
      { signal },
    ),
  // "Delete" archives the institution.
  remove: (id: string, signal: AbortSignal) =>
    api.delete<{ id: string }>(`${TENANTS}/${id}`, { signal }),
};

const useTenantsState = () => {
  const list = useApiResource<TenantListItem, TenantFilters, typeof actions>({
    filters: TENANT_FILTERS,
    list: (filters, signal) =>
      api.list<TenantListItem>(TENANTS, { params: filters, signal }),
    actions,
  });
  const summary = useApi(
    (_: void, signal) =>
      api.get<TenantSummary>(`${TENANTS}/summary`, { signal }),
    { immediate: true },
  );

  // The wizard: one draft by id, the slug check, and the connection test (nothing is stored by the last two).
  const draft = useApi((id: string, signal) =>
    api.get<TenantDraft>(`${TENANTS}/${id}`, { signal }),
  );
  const checkSlug = useApi(
    (input: { slug: string; exceptId?: string }, signal) =>
      api.get<{ available: boolean }>(`${TENANTS}/slug-check`, {
        params: input,
        signal,
      }),
  );
  const testConnection = useApi((databaseUrl: string, signal) =>
    api.post<ConnectionResult>(
      `${TENANTS}/test-connection`,
      { databaseUrl },
      { signal },
    ),
  );

  // Step 2 of the wizard: the dates and modules of one draft, and saving them.
  const modules = useApi((id: string, signal) =>
    api.get<TenantModulesSetup>(`${TENANTS}/${id}/modules`, { signal }),
  );
  const saveModules = useApi(
    (input: { id: string; body: SaveModulesBody }, signal) =>
      api.put<TenantModulesSetup>(
        `${TENANTS}/${input.id}/modules`,
        input.body,
        {
          signal,
        },
      ),
  );

  // The detail page of one institution.
  const overview = useApi((id: string, signal) =>
    api.get<TenantOverview>(`${TENANTS}/${id}/overview`, { signal }),
  );

  // Step 3: starts the institution (active or on trial).
  const activate = useApi(
    (input: { id: string; body: ActivateTenantBody }, signal) =>
      api.post<TenantDraft>(`${TENANTS}/${input.id}/activate`, input.body, {
        signal,
      }),
  );

  // Reload both after a change somewhere else (the "Try again" button, or after an action).
  const { refresh } = list;
  const { run } = summary;
  const reload = useCallback(() => {
    void refresh();
    void run();
  }, [refresh, run]);

  return {
    list,
    summary,
    reload,
    draft,
    checkSlug,
    testConnection,
    modules,
    saveModules,
    activate,
    overview,
  };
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
