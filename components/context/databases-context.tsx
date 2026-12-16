"use client";

import { createContext, useCallback, useContext, type ReactNode } from "react";
import { useApi, useApiResource, type ListFilters } from "@/hooks/use-api";
import type {
  DatabaseDetail,
  DatabaseListItem,
  DatabaseSummary,
  MeasureAllResult,
} from "@/lib/databases/types";
import type { ReplaceUrlBody } from "@/lib/databases/validation";
import { api } from "@/lib/services/api/api.service";
import type { ConnectionResult } from "@/lib/tenants/types";

// Database configuration: where each institution's data lives. Mounted in
// `app/platform/(app)/databases/layout.tsx` (the list page and the page of one institution).
//
//   const { list, summary, detail, measure, replace, testConnection } = useDatabases();
//   list.items, list.setFilters({ health: "unreachable" }), list.actions.measureAll.run()
//   detail.run(id)  ->  detail.data;  measure.run(id) (then detail.run(id));  replace.run({ id, body })

const DB = "/api/platform/databases";

type DbFilters = ListFilters & { search: string; health: string };
const filters: DbFilters = { page: 1, pageSize: 10, search: "", health: "" };

const actions = {
  // Checks every institution and saves a size row for each one that answers.
  measureAll: (_: void, signal: AbortSignal) =>
    api.post<MeasureAllResult>(`${DB}/measure`, undefined, { signal }),
};

const useDatabasesState = () => {
  const list = useApiResource<DatabaseListItem, DbFilters, typeof actions>({
    filters,
    list: (value, signal) =>
      api.list<DatabaseListItem>(DB, { params: value, signal }),
    actions,
  });
  const summary = useApi(
    (_: void, signal) => api.get<DatabaseSummary>(`${DB}/summary`, { signal }),
    { immediate: true },
  );
  const detail = useApi((id: string, signal) =>
    api.get<DatabaseDetail>(`${DB}/${id}`, { signal }),
  );
  const measure = useApi((id: string, signal) =>
    api.post<DatabaseDetail>(`${DB}/${id}/measure`, undefined, { signal }),
  );
  const replace = useApi(
    (input: { id: string; body: ReplaceUrlBody }, signal) =>
      api.put<DatabaseDetail>(`${DB}/${input.id}/url`, input.body, { signal }),
  );
  // The same server-side test the setup wizard uses. Nothing is stored.
  const testConnection = useApi((databaseUrl: string, signal) =>
    api.post<ConnectionResult>(
      "/api/platform/tenants/test-connection",
      { databaseUrl },
      { signal },
    ),
  );

  // Reload the list and the cards after a change somewhere else.
  const { refresh } = list;
  const { run } = summary;
  const reload = useCallback(() => {
    void refresh();
    void run();
  }, [refresh, run]);

  return { list, summary, detail, measure, replace, testConnection, reload };
};

const DatabasesContext = createContext<ReturnType<
  typeof useDatabasesState
> | null>(null);

const DatabasesProvider = ({ children }: { children: ReactNode }) => (
  <DatabasesContext.Provider value={useDatabasesState()}>
    {children}
  </DatabasesContext.Provider>
);

export const useDatabases = () => {
  const value = useContext(DatabasesContext);
  if (!value)
    throw new Error("useDatabases must be used inside DatabasesProvider");
  return value;
};

export default DatabasesProvider;
