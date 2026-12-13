"use client";

import {
  CalendarDays,
  CircleSlash,
  CreditCard,
  Plus,
  SearchX,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useState } from "react";
import PageHeader from "@/components/layout/page-header";
import DataTable from "@/components/shared/data-table";
import SearchInput from "@/components/shared/search-input";
import StatusPage from "@/components/shared/status-page";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useApi, useApiResource, type ListFilters } from "@/hooks/use-api";
import type {
  PaymentResult,
  PaymentsSummary,
  PlatformPaymentRow,
} from "@/lib/payments/types";
import { api } from "@/lib/services/api/api.service";
import { formatMoney } from "@/utils/currency";
import paymentColumns from "./_components/payment-columns";
import PickInstitution from "./_components/pick-institution";

const PAYMENTS = "/api/platform/payments";
const TABS = [
  { label: "All payments", status: "", due: "" },
  { label: "Pending", status: "pending", due: "" },
  { label: "Due soon", status: "", due: "true" },
];

type PaymentFilters = ListFilters & {
  search: string;
  status: string;
  due: string;
};
const FILTERS: PaymentFilters = {
  page: 1,
  pageSize: 10,
  search: "",
  status: "",
  due: "",
};

// A payment is verified from this screen; everything else is done on the institution's payments tab.
const actions = {
  verify: (row: { tenantId: string; id: string }, signal: AbortSignal) =>
    api.patch<PaymentResult>(
      `/api/platform/tenants/${row.tenantId}/payments/${row.id}`,
      { action: "verify" },
      { signal },
    ),
};

const Cards = ({ summary }: { summary: PaymentsSummary | null }) => {
  const cards: {
    label: string;
    value: string | undefined;
    note: string;
    icon: LucideIcon;
  }[] = [
    {
      label: "Collected this month",
      value: summary
        ? formatMoney(
            summary.collectedThisMonth.amount,
            summary.collectedThisMonth.currency,
          )
        : undefined,
      note: "Verified payments",
      icon: CreditCard,
    },
    {
      label: "Due in 30 days",
      value: summary ? String(summary.dueSoon) : undefined,
      note: "Institutions to renew",
      icon: CalendarDays,
    },
    {
      label: "Pending verification",
      value: summary ? String(summary.pendingVerification) : undefined,
      note: "Entered, not checked",
      icon: TriangleAlert,
    },
    {
      label: "Blocked now",
      value: summary ? String(summary.blocked) : undefined,
      note: "Expired or suspended",
      icon: CircleSlash,
    },
  ];
  return (
    <div className="flex flex-wrap gap-4">
      {cards.map(({ label, value, note, icon: Icon }) => (
        <Card key={label} size="sm" className="flex-1 basis-50">
          <CardContent>
            <div className="flex justify-between text-[13px] text-muted-foreground">
              {label}
              <Icon className="size-4" />
            </div>
            {value === undefined ? (
              <Skeleton className="mt-2 h-8 w-20" />
            ) : (
              <div className="mt-1.5 text-3xl font-bold">{value}</div>
            )}
            <div className="mt-0.5 text-xs text-muted-foreground">{note}</div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

// Subscriptions and payments: payments of every institution, with the numbers that need attention.
// Two reads and one action, so no context (rule 9): the page uses the hooks directly.
const PlatformPaymentsPage = () => {
  const [picking, setPicking] = useState(false);
  const [text, setText] = useState("");
  const list = useApiResource<
    PlatformPaymentRow,
    PaymentFilters,
    typeof actions
  >({
    filters: FILTERS,
    list: (filters, signal) =>
      api.list<PlatformPaymentRow>(PAYMENTS, { params: filters, signal }),
    actions,
  });
  const summary = useApi(
    (_: void, signal) =>
      api.get<PaymentsSummary>(`${PAYMENTS}/summary`, { signal }),
    { immediate: true },
  );

  // Search the server 300 ms after the last key, not on every key.
  const { setFilters } = list;
  useEffect(() => {
    if (text.trim() === list.filters.search) return;
    const timer = setTimeout(() => setFilters({ search: text.trim() }), 300);
    return () => clearTimeout(timer);
  }, [text, list.filters.search, setFilters]);

  const { run: reloadSummary } = summary;
  const verify = async (row: PlatformPaymentRow) => {
    const res = await list.actions.verify.run({
      tenantId: row.tenantId,
      id: row.id,
    });
    if (res.success) void reloadSummary();
  };

  return (
    <>
      <PageHeader
        title="Subscriptions and payments"
        description="Who has paid and until when."
        actions={
          <Button onClick={() => setPicking(true)}>
            <Plus data-icon="inline-start" />
            Record payment
          </Button>
        }
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <Cards summary={summary.data} />
        {list.actions.verify.isFailed && (
          <p className="text-sm text-destructive">
            {list.actions.verify.message}
          </p>
        )}
        <DataTable
          source={list}
          columns={paymentColumns(verify, list.actions.verify.isPending)}
          rowKey={(p) => p.id}
          noun="payments"
          errorText="The payments could not be loaded."
          filters={TABS.map((tab) => (
            <Button
              key={tab.label}
              size="sm"
              className="rounded-full"
              variant={
                list.filters.status === tab.status &&
                list.filters.due === tab.due
                  ? "default"
                  : "outline"
              }
              onClick={() =>
                list.setFilters({ status: tab.status, due: tab.due })
              }
            >
              {tab.label}
            </Button>
          ))}
          search={
            <SearchInput
              placeholder="Search by institution"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          }
          empty={
            <StatusPage
              className="min-h-110 p-0"
              icon={<SearchX />}
              code={list.isFiltered ? "NO RESULTS" : "NOTHING YET"}
              title={list.isFiltered ? "No payments found" : "No payments yet"}
              description={
                list.isFiltered
                  ? "Nothing matches your search or filters."
                  : "Payments you record for an institution appear here."
              }
              actions={
                list.isFiltered ? (
                  <Button
                    onClick={() => {
                      setText("");
                      list.resetFilters();
                    }}
                  >
                    Clear filters
                  </Button>
                ) : (
                  <Button onClick={() => setPicking(true)}>
                    Record payment
                  </Button>
                )
              }
            />
          }
        />
      </div>
      <PickInstitution open={picking} onOpenChange={setPicking} />
    </>
  );
};

export default PlatformPaymentsPage;
