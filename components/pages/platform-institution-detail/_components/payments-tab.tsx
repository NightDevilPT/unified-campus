"use client";

import { Paperclip, Plus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { usePayments } from "@/components/context/payments-context";
import { useTenants } from "@/components/context/tenants-context";
import DataTable, { type DataColumn } from "@/components/shared/data-table";
import FormField from "@/components/shared/form-field";
import RecordPaymentDialog, {
  methodLabel,
} from "@/components/shared/record-payment-dialog";
import FormPanel from "@/components/shared/form-panel";
import PaymentStatusBadge from "@/components/shared/payment-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import type { PaymentView } from "@/lib/payments/types";
import type { TenantOverview } from "@/lib/tenants/types";
import { formatMoney } from "@/utils/currency";
import { formatDate, isoDay, toDay } from "@/utils/date";
import { capitalize } from "@/utils/text";

const STATE_TEXT = {
  paid: "Paid",
  pending: "Waiting for verification",
  unpaid: "No payment yet",
};

// "Void": a reason is required. Access is recalculated from the payments that remain.
const VoidDialog = ({
  payment,
  accessUntil,
  onClose,
  onDone,
}: {
  payment: PaymentView | null;
  accessUntil: string | null; // the institution's current "Access until"
  onClose: () => void;
  onDone: () => void;
}) => {
  const { list } = usePayments();
  const change = list.actions.change;
  const [reason, setReason] = useState("");
  const close = () => {
    change.reset();
    setReason("");
    onClose();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!payment) return;
    const res = await change.run({
      id: payment.id,
      body: { action: "void", reason },
    });
    if (res.success) {
      close();
      onDone();
    }
  };
  return (
    <FormPanel
      title="Void this payment?"
      description={
        payment
          ? `${formatMoney(payment.amount, payment.currency)} for ${formatDate(payment.periodFrom)} to ${formatDate(payment.periodTo)}. A voided payment stays in the history but no longer counts towards access.`
          : undefined
      }
      formId="void-payment"
      onSubmit={submit}
      dialog={{ open: !!payment, onOpenChange: (o) => !o && close() }}
      actions={
        <>
          <Button variant="outline" type="button" onClick={close}>
            Keep it
          </Button>
          <Button
            variant="destructive"
            type="submit"
            form="void-payment"
            disabled={change.isPending}
          >
            {change.isPending ? "Voiding..." : "Void payment"}
          </Button>
        </>
      }
    >
      {payment && (
        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          {!payment.onVoid ? (
            "This payment is not verified yet, so access does not change."
          ) : payment.onVoid.noSavedDate ? (
            <>
              Access stays at <b>{formatDate(payment.onVoid.validUntil)}</b>. No
              earlier date was saved for this payment (it was verified before
              that existed). Set the date in Edit if it should change.
            </>
          ) : (
            <>
              Access until goes from <b>{formatDate(accessUntil)}</b> to{" "}
              <b>{formatDate(payment.onVoid.validUntil)}</b>.
              {payment.onVoid.validUntil < isoDay(new Date()) && (
                <span className="text-destructive">
                  {" "}
                  That date has already passed: the institution will expire.
                </span>
              )}
            </>
          )}
        </div>
      )}
      <FormField name="reason" label="Reason" error={change.error}>
        {(c) => (
          <Textarea
            {...c}
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}
      </FormField>
    </FormPanel>
  );
};

// The "Subscription and payments" tab of the institution detail page (wireframes C4, C9, F1).
const PaymentsTab = ({ tenant }: { tenant: TenantOverview }) => {
  const { list } = usePayments();
  const { overview } = useTenants();
  const [recording, setRecording] = useState(false);
  const [voiding, setVoiding] = useState<PaymentView | null>(null);
  const [editingPayment, setEditingPayment] = useState<PaymentView | null>(
    null,
  );
  const change = list.actions.change;
  const sub = tenant.subscription;
  const archived = tenant.status === "archived";
  // Paid access that has not ended yet: the next payment continues after it. A trial, an expired, suspended
  // or cancelled subscription has no paid time to continue, so a payment starts today.
  const runningUntil =
    sub?.status === "active" && sub.validUntil >= toDay(new Date())
      ? sub.validUntil
      : null;

  // A payment can move the access dates: read the institution again.
  const reloadOverview = () => void overview.run(tenant.id);
  const verify = async (p: PaymentView) => {
    const res = await change.run({ id: p.id, body: { action: "verify" } });
    if (res.success) reloadOverview();
  };

  const columns: DataColumn<PaymentView>[] = [
    {
      id: "paidOn",
      header: "Paid on",
      hideable: false,
      cell: (p) => formatDate(p.paidOn),
    },
    {
      id: "amount",
      header: "Amount",
      hideable: false,
      cell: (p) => (
        <span className="font-semibold">
          {formatMoney(p.amount, p.currency)}
        </span>
      ),
    },
    {
      id: "period",
      header: "Covers",
      cell: (p) => `${formatDate(p.periodFrom)} to ${formatDate(p.periodTo)}`,
    },
    {
      id: "method",
      header: "Method",
      cell: (p) => methodLabel(p.method),
    },
    { id: "reference", header: "Reference", cell: (p) => p.referenceNo ?? "-" },
    {
      id: "status",
      header: "Status",
      hideable: false,
      cell: (p) => (
        <div className="flex flex-col gap-0.5">
          <PaymentStatusBadge status={p.status} />
          {p.status === "void" && p.voidReason && (
            <span className="text-xs text-muted-foreground">
              {p.voidReason}
            </span>
          )}
        </div>
      ),
    },
    {
      id: "proof",
      header: "Proof",
      cell: (p) =>
        p.proof ? (
          <a
            href={p.proof.url}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-primary underline-offset-4 hover:underline"
          >
            <Paperclip className="size-3.5" />
            {p.proof.fileName}
          </a>
        ) : (
          "-"
        ),
    },
    {
      id: "actions",
      header: "",
      hideable: false,
      className: "w-10 text-right",
      cell: (p) =>
        p.status === "void" ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Payment actions"
                />
              }
            >
              ...
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setEditingPayment(p)}>
                Edit
              </DropdownMenuItem>
              {p.status === "pending" && (
                <DropdownMenuItem onClick={() => verify(p)}>
                  Verify
                </DropdownMenuItem>
              )}
              <DropdownMenuItem
                variant="destructive"
                onClick={() => setVoiding(p)}
              >
                Void
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
    },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-4">
        <Card size="sm" className="min-w-0 flex-[1_1_220px]">
          <CardContent>
            <div className="text-[13px] text-muted-foreground">Payment</div>
            <div className="mt-1.5 text-2xl font-bold">
              {STATE_TEXT[tenant.payment.state]}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {tenant.payment.pendingCount
                ? `${tenant.payment.pendingCount} waiting for verification`
                : "Verified payments set the access end date"}
            </div>
          </CardContent>
        </Card>
        <Card size="sm" className="min-w-0 flex-[1_1_220px]">
          <CardContent>
            <div className="text-[13px] text-muted-foreground">
              Access until
            </div>
            <div className="mt-1.5 text-2xl font-bold">
              {sub ? formatDate(sub.validUntil) : "Not set"}
            </div>
            <div className="mt-0.5 text-xs text-muted-foreground">
              {sub
                ? `${capitalize(sub.status)}, from ${formatDate(sub.validFrom)}`
                : "Set the dates in the setup"}
            </div>
          </CardContent>
        </Card>
      </div>

      <DataTable
        source={list}
        columns={columns}
        rowKey={(p) => p.id}
        noun="payments"
        filters={<div className="text-base font-bold">Payments</div>}
        search={
          <Button
            onClick={() => setRecording(true)}
            disabled={archived || !sub}
          >
            <Plus data-icon="inline-start" />
            Record payment
          </Button>
        }
        empty={
          <div className="py-8 text-center text-muted-foreground">
            {sub
              ? "No payment recorded yet."
              : "Set the validity dates first (step 2 of the setup), then record payments."}
          </div>
        }
      />
      {change.isFailed && !voiding && (
        <p className="text-sm text-destructive">{change.message}</p>
      )}

      <RecordPaymentDialog
        key={`record-${runningUntil}`} // starts again when the access date moves, so the dates are suggested anew
        accessUntil={runningUntil}
        open={recording}
        onOpenChange={setRecording}
        onDone={reloadOverview}
      />
      <RecordPaymentDialog
        key={editingPayment?.id ?? "edit"}
        payment={editingPayment}
        open={!!editingPayment}
        onOpenChange={(o) => !o && setEditingPayment(null)}
        onDone={reloadOverview}
      />
      <VoidDialog
        payment={voiding}
        accessUntil={sub?.validUntil ?? null}
        onClose={() => setVoiding(null)}
        onDone={reloadOverview}
      />
    </div>
  );
};

export default PaymentsTab;
