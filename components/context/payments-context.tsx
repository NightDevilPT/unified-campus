"use client";

import { createContext, useContext, type ReactNode } from "react";
import { toForm } from "@/components/context/tenants-context";
import { useApiResource, type ListFilters } from "@/hooks/use-api";
import { api } from "@/lib/services/api/api.service";
import type { PaymentResult, PaymentView } from "@/lib/payments/types";
import type {
  ChangePaymentBody,
  EditPaymentBody,
  RecordPaymentBody,
} from "@/lib/payments/validation";

// The payments of ONE institution (the Subscription and payments tab of its detail page). Mounted in
// `app/platform/(app)/institutions/[id]/layout.tsx`, which knows the id.
//
//   const { list } = usePayments();
//   list.items, list.pagination, list.setPage(2)
//   list.actions.record.run({ amount: "12000", ..., proof })  ->  PaymentResult (the list reloads)
//   list.actions.change.run({ id, body: { action: "verify" } })
//   list.actions.change.run({ id, body: { action: "void", reason: "wrong amount" } })
//   list.actions.change.run({ id, body: { action: "edit", amount, method, ... } })  (correct a wrong entry)

const filters: ListFilters = { page: 1, pageSize: 10 };

// The proof file travels with the fields as multipart.
type RecordInput = Omit<RecordPaymentBody, "verify"> & {
  verify?: boolean;
  proof?: File | null;
};

const usePaymentsState = (tenantId: string) => {
  const base = `/api/platform/tenants/${tenantId}/payments`;
  const list = useApiResource<
    PaymentView,
    ListFilters,
    {
      record: (
        body: RecordInput,
        signal: AbortSignal,
      ) => ReturnType<typeof api.post<PaymentResult>>;
      change: (
        input: { id: string; body: ChangePaymentBody | EditPaymentBody },
        signal: AbortSignal,
      ) => ReturnType<typeof api.patch<PaymentResult>>;
    }
  >({
    filters,
    list: (value, signal) =>
      api.list<PaymentView>(base, { params: value, signal }),
    actions: {
      record: (body, signal) =>
        api.post<PaymentResult>(
          base,
          toForm({ ...body, verify: body.verify ? "true" : "false" } as never),
          { signal, idempotent: true },
        ),
      change: (input, signal) =>
        api.patch<PaymentResult>(`${base}/${input.id}`, input.body, {
          signal,
        }),
    },
  });
  return { tenantId, list };
};

const PaymentsContext = createContext<ReturnType<
  typeof usePaymentsState
> | null>(null);

const PaymentsProvider = ({
  tenantId,
  children,
}: {
  tenantId: string;
  children: ReactNode;
}) => (
  <PaymentsContext.Provider value={usePaymentsState(tenantId)}>
    {children}
  </PaymentsContext.Provider>
);

export const usePayments = () => {
  const value = useContext(PaymentsContext);
  if (!value)
    throw new Error("usePayments must be used inside PaymentsProvider");
  return value;
};

export default PaymentsProvider;
