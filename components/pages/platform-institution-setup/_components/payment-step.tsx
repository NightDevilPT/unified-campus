"use client";

import { usePayments } from "@/components/context/payments-context";
import RecordPaymentDialog from "@/components/shared/record-payment-dialog";
import PaymentStatusBadge from "@/components/shared/payment-status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { TenantDraft } from "@/lib/tenants/types";
import { formatMoney } from "@/utils/currency";
import { formatDate } from "@/utils/date";

type PaymentStepProps = {
  draft: TenantDraft;
  required: boolean; // the platform needs a verified payment before activation
  onBack: () => void;
  onNext: () => void;
};

// Step 3 of the wizard: what the institution paid. Several payments can be added; a verified one sets
// how long access runs. When the platform requires a payment, "Next" waits for a verified one.
const PaymentStep = ({ required, onBack, onNext }: PaymentStepProps) => {
  const { list } = usePayments();
  const paid = list.items.some((p) => p.status === "verified");
  const waiting = list.items.some((p) => p.status === "pending");

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[2_1_460px]">
          <CardContent className="flex flex-col gap-4">
            <div>
              <div className="text-base font-bold">Record a payment</div>
              <div className="mt-0.5 text-muted-foreground">
                {required
                  ? "A verified payment is needed before this institution can be activated."
                  : "Optional. You can also record payments later from the institution page."}
              </div>
            </div>
            <RecordPaymentDialog
              inline
              open
              onOpenChange={() => undefined}
              onDone={() => void list.refresh()}
            />
          </CardContent>
        </Card>

        <Card className="min-w-0 flex-[1_1_300px]">
          <CardContent className="flex flex-col gap-3">
            <div className="text-base font-bold">Payments</div>
            <div className="text-[13px] text-muted-foreground">
              {paid
                ? "A payment is verified. Access follows its end date."
                : waiting
                  ? "Waiting for verification (use the payments tab on the institution page, or record it as verified)."
                  : required
                    ? "No payment yet."
                    : "No payment yet (optional)."}
            </div>
            {list.items.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 border-t pt-3"
              >
                <div>
                  <div className="font-semibold">
                    {formatMoney(p.amount, p.currency)}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {formatDate(p.periodFrom)} to {formatDate(p.periodTo)}
                  </div>
                </div>
                <PaymentStatusBadge status={p.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <div className="flex items-center gap-3">
          {required && !paid && (
            <span className="text-xs text-muted-foreground">
              Record and verify a payment to continue.
            </span>
          )}
          <Button onClick={onNext} disabled={required && !paid}>
            {paid || required ? "Next: Review" : "Skip for now"}
          </Button>
        </div>
      </div>
    </div>
  );
};

export default PaymentStep;
