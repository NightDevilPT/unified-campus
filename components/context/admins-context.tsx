"use client";

import { createContext, useContext, type ReactNode } from "react";
import { useApiResource, type ListFilters } from "@/hooks/use-api";
import { api } from "@/lib/services/api/api.service";
import type {
  AdminChangeResult,
  AdminView,
  CreateAdminResult,
} from "@/lib/platform-admins/types";
import type {
  AdminActionBody,
  CreateAdminBody,
} from "@/lib/platform-admins/validation";

// Platform admins (the people who sign in to this portal). Mounted in `app/platform/(app)/admins/layout.tsx`.
//
//   const { list } = useAdmins();
//   list.items, list.pagination, list.setFilters({ search, status })
//   list.actions.create.run({ fullName, email, phone })  ->  { admin, inviteSent } (the list reloads)
//   list.actions.change.run({ id, body: { action: "disable" } })  (also enable, reset_password, resend_invite)

const ADMINS = "/api/platform/admins";

type AdminFilters = ListFilters & { search: string; status: string };
const filters: AdminFilters = { page: 1, pageSize: 10, search: "", status: "" };

const actions = {
  create: (body: CreateAdminBody, signal: AbortSignal) =>
    api.post<CreateAdminResult>(ADMINS, body, { signal, idempotent: true }),
  change: (input: { id: string; body: AdminActionBody }, signal: AbortSignal) =>
    api.patch<AdminChangeResult>(`${ADMINS}/${input.id}`, input.body, {
      signal,
    }),
};

const useAdminsState = () => ({
  list: useApiResource<AdminView, AdminFilters, typeof actions>({
    filters,
    list: (value, signal) =>
      api.list<AdminView>(ADMINS, { params: value, signal }),
    actions,
  }),
});

const AdminsContext = createContext<ReturnType<typeof useAdminsState> | null>(
  null,
);

const AdminsProvider = ({ children }: { children: ReactNode }) => (
  <AdminsContext.Provider value={useAdminsState()}>
    {children}
  </AdminsContext.Provider>
);

export const useAdmins = () => {
  const value = useContext(AdminsContext);
  if (!value) throw new Error("useAdmins must be used inside AdminsProvider");
  return value;
};

export default AdminsProvider;
