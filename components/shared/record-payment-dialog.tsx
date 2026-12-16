"use client";

import { useState, type FormEvent } from "react";
import { usePayments } from "@/components/context/payments-context";
import DatePicker from "@/components/shared/date-picker";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import { FieldGroup } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type {
  PaymentMethod,
  PaymentResult,
  PaymentView,
} from "@/lib/payments/types";
import { formatDate, isoDay, shiftDay } from "@/utils/date";
import { FILE_RULES } from "@/utils/file";

export const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "bank_transfer", label: "Bank transfer" },
  { value: "upi", label: "UPI" },
  { value: "cheque", label: "Cheque" },
  { value: "cash", label: "Cash" },
  { value: "other", label: "Other" },
];

export const methodLabel = (method: PaymentMethod) =>
  PAYMENT_METHODS.find((m) => m.value === method)?.label ?? method;

type RecordPaymentDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: (result: PaymentResult) => void; // after a saved payment (the access date may have moved)
  payment?: PaymentView | null; // set: the dialog corrects that payment instead of recording a new one
  inline?: boolean; // true: the form sits on the page (a wizard step) instead of in a dialog; `open` is ignored
  onCancel?: () => void; // inline only: shows a Cancel button
  accessUntil?: string | null; // end of the paid access that is running now: a new payment then continues the day after it
};

// "Record payment" and "Edit payment": the fields, an optional proof, and whether to verify at once.
// Used on the institution detail page (payments tab) and in the setup wizard (review step). Needs
// `PaymentsProvider` above it.
const RecordPaymentDialog = ({
  open,
  onOpenChange,
  onDone,
  payment,
  inline,
  onCancel,
  accessUntil,
}: RecordPaymentDialogProps) => {
  const { list } = usePayments();
  const editing = !!payment;
  const save = editing ? list.actions.change : list.actions.record;
  const today = isoDay(new Date());
  const [amount, setAmount] = useState(payment?.amount ?? "");
  const [method, setMethod] = useState<PaymentMethod>(
    payment?.method ?? "bank_transfer",
  );
  const [referenceNo, setReferenceNo] = useState(payment?.referenceNo ?? "");
  const [paidOn, setPaidOn] = useState(payment?.paidOn ?? today);
  const [periodFrom, setPeriodFrom] = useState(
    payment?.periodFrom ?? (accessUntil ? shiftDay(accessUntil, 1) : today),
  );
  const [periodTo, setPeriodTo] = useState(payment?.periodTo ?? "");
  const [notes, setNotes] = useState(payment?.notes ?? "");
  const [proof, setProof] = useState<File | null>(null);
  const [verify, setVerify] = useState(true);

  const close = (next: boolean) => {
    if (!next) save.reset();
    onOpenChange(next);
    if (!next && inline) onCancel?.();
  };
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const fields = {
      amount,
      method,
      referenceNo,
      paidOn,
      periodFrom,
      periodTo,
      notes,
    };
    const res = payment
      ? await list.actions.change.run({
          id: payment.id,
          body: { action: "edit", ...fields },
        })
      : await list.actions.record.run({
          ...fields,
          currency: "INR",
          verify,
          proof,
        });
    if (res.success) {
      setAmount("");
      setReferenceNo("");
      setPeriodTo("");
      setNotes("");
      setProof(null);
      save.reset();
      onOpenChange(false);
      onDone(res.data as PaymentResult);
    }
  };

  const fields = (
    <>
      {save.isFailed && !save.error?.details?.length && (
        <p className="text-sm text-destructive">{save.message}</p>
      )}
      <div className="grid grid-cols-2 gap-4">
        <FormField name="amount" label="Amount (INR)" error={save.error}>
          {(c) => (
            <Input
              {...c}
              inputMode="decimal"
              placeholder="12000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          )}
        </FormField>
        <FormField name="method" label="Method" error={save.error}>
          {(c) => (
            <Select
              value={method}
              onValueChange={(v) => v && setMethod(v as PaymentMethod)}
              items={PAYMENT_METHODS}
            >
              <SelectTrigger id={c.id} className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </FormField>
      </div>
      <FormField
        name="referenceNo"
        label="Reference number"
        error={save.error}
        description="Transaction or cheque number. Needed for bank transfer, UPI and cheque."
      >
        {(c) => (
          <Input
            {...c}
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
          />
        )}
      </FormField>
      {!editing && accessUntil && (
        <p className="text-sm text-muted-foreground">
          Access is paid until {formatDate(accessUntil)}. This payment continues
          the day after, so no paid time is lost. Change &quot;Covers from&quot;
          only if it should start on another day.
        </p>
      )}
      <div className="grid grid-cols-3 gap-4">
        <FormField name="paidOn" label="Paid on" error={save.error}>
          {(c) => <DatePicker {...c} value={paidOn} onChange={setPaidOn} />}
        </FormField>
        <FormField name="periodFrom" label="Covers from" error={save.error}>
          {(c) => (
            <DatePicker {...c} value={periodFrom} onChange={setPeriodFrom} />
          )}
        </FormField>
        <FormField name="periodTo" label="Covers until" error={save.error}>
          {(c) => <DatePicker {...c} value={periodTo} onChange={setPeriodTo} />}
        </FormField>
      </div>
      {!editing && (
        <FormField
          name="proof"
          label="Proof (optional)"
          error={save.error}
          description={FILE_RULES.payment_proof.label}
        >
          {(c) => (
            <Input
              {...c}
              type="file"
              accept={FILE_RULES.payment_proof.types.join(",")}
              onChange={(e) => setProof(e.target.files?.[0] ?? null)}
            />
          )}
        </FormField>
      )}
      <FormField name="notes" label="Notes (optional)" error={save.error}>
        {(c) => (
          <Textarea
            {...c}
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        )}
      </FormField>
      {!editing && (
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox"
            className="mt-1"
            checked={verify}
            onChange={(e) => setVerify(e.target.checked)}
          />
          <span>
            <b>Verify now.</b> The money is received: extend access straight
            away. Leave it off to verify later.
          </span>
        </label>
      )}
    </>
  );

  const buttons = (
    <>
      {inline && onCancel && (
        <Button variant="outline" type="button" onClick={() => close(false)}>
          Cancel
        </Button>
      )}
      {!inline && (
        <Button variant="outline" type="button" onClick={() => close(false)}>
          Cancel
        </Button>
      )}
      <Button type="submit" form="payment-form" disabled={save.isPending}>
        {save.isPending
          ? "Saving..."
          : editing
            ? "Save changes"
            : "Record payment"}
      </Button>
    </>
  );

  if (inline)
    return (
      <form id="payment-form" onSubmit={submit} noValidate>
        <FieldGroup className="gap-5">{fields}</FieldGroup>
        <div className="mt-5 flex gap-2">{buttons}</div>
      </form>
    );

  return (
    <FormPanel
      title={editing ? "Edit payment" : "Record payment"}
      description={
        editing
          ? "Correct a wrong entry. A verified payment moves the access date again."
          : "What the institution paid. Access runs to the end of the latest verified period."
      }
      formId="payment-form"
      onSubmit={submit}
      dialog={{ open, onOpenChange: close, className: "sm:max-w-xl" }}
      actions={buttons}
    >
      {fields}
    </FormPanel>
  );
};

export default RecordPaymentDialog;
