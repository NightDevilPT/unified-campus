"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useTenants } from "@/components/context/tenants-context";
import CheckItem from "@/components/shared/check-item";
import FormField from "@/components/shared/form-field";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import type { TenantDraft, TenantModulesSetup } from "@/lib/tenants/types";
import { formatDate } from "@/utils/date";
import { capitalize } from "@/utils/text";

const LIST = "/platform/institutions";
const START = [
  {
    value: "activate",
    label: "Activate now",
    text: "Creates the database tables and starts access on the valid-from date. Add Tenant Admins next.",
  },
  {
    value: "trial",
    label: "Start as trial",
    text: "Set a trial end date. Access stops when the trial ends.",
  },
  {
    value: "draft",
    label: "Keep as draft",
    text: "Nothing is live. Finish later.",
  },
] as const;
type Start = (typeof START)[number]["value"];

type ReviewStepProps = {
  draft: TenantDraft;
  onBack: () => void;
  onEdit: (step: number) => void; // 0 = details, 1 = modules, 2 = payment
};

// One block of the review: a title with its Edit link, and its content.
const Section = ({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) => (
  <Card size="sm" className="min-w-0 flex-[1_1_300px]">
    <CardContent className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <b>{title}</b>
        <Button variant="link" size="sm" onClick={onEdit}>
          Edit
        </Button>
      </div>
      {children}
    </CardContent>
  </Card>
);

const Value = ({ label, children }: { label: string; children: ReactNode }) => (
  <div className="min-w-36 flex-[1_1_150px]">
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className="mt-0.5 font-semibold">{children}</div>
  </div>
);

const ReviewForm = ({
  draft,
  setup,
  onBack,
  onEdit,
}: ReviewStepProps & { setup: TenantModulesSetup }) => {
  const router = useRouter();
  const { activate, reload } = useTenants();
  // Trial start is switched off for now (its radio is disabled), so the default is always activate.
  const [start, setStart] = useState<Start>("activate");
  const [trialEndsAt, setTrialEndsAt] = useState(setup.trialEndsAt ?? "");
  const enabled = setup.modules.filter((m) => m.enabled);

  const detailsDone = !!(
    draft.name &&
    draft.slug &&
    draft.institutionType &&
    draft.contactEmail
  );
  const database = draft.database;
  const connected = database?.health === "connected";
  const modulesDone = setup.saved && enabled.length > 0;
  // Payment: when the platform requires one, activation waits for a verified payment (recorded in step 3).
  const payState = setup.payment.state;
  const paymentDone = payState === "paid";
  const paymentOk = !setup.payment.required || paymentDone;
  const ready = detailsDone && connected && modulesDone && paymentOk;

  // The server checks everything again; on success the institution is live and its detail page opens.
  const startNow = async () => {
    const res = await activate.run({
      id: draft.id,
      body: {
        start: start === "trial" ? "trial" : "activate",
        trialEndsAt: start === "trial" ? trialEndsAt || null : null,
      },
    });
    if (res.success) {
      reload();
      router.push(`${LIST}/${draft.id}`);
    }
  };

  const startText =
    start === "draft"
      ? "Draft"
      : start === "trial"
        ? `Trial${trialEndsAt ? ` until ${formatDate(trialEndsAt)}` : ""}`
        : "Active";

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[2_1_460px]">
          <CardContent className="flex flex-col gap-5">
            <div className="text-base font-bold">Review</div>

            <div className="flex flex-wrap items-start gap-4">
              <Section
                title="Institution and database"
                onEdit={() => onEdit(0)}
              >
                <div className="flex flex-wrap gap-3">
                  <Value label="Name">{draft.name}</Value>
                  <Value label="Slug">{draft.slug}</Value>
                  <Value label="Type">
                    {capitalize(draft.institutionType)}
                  </Value>
                  <Value label="Database">
                    {database
                      ? `${database.host ?? "Own URL"}, ${database.health}`
                      : "Not set"}
                  </Value>
                </div>
              </Section>
              <Section title="Validity" onEdit={() => onEdit(1)}>
                <div className="flex flex-wrap gap-3">
                  <Value label="From">{formatDate(setup.validFrom)}</Value>
                  <Value label="Until">{formatDate(setup.validUntil)}</Value>
                  <Value label="Start">{startText}</Value>
                </div>
              </Section>
            </div>

            <Section
              title={`Modules enabled (${enabled.length})`}
              onEdit={() => onEdit(1)}
            >
              <div className="flex flex-wrap gap-1.5">
                {enabled.map((m) => (
                  <Badge key={m.code} variant="secondary">
                    {m.name}
                  </Badge>
                ))}
              </div>
              <div className="text-[13px] text-muted-foreground">
                Tenant Admins get full access to these.
              </div>
            </Section>

            <div>
              <div className="mb-3 text-base font-bold">
                How should it start?
              </div>
              <RadioGroup
                value={start}
                onValueChange={(v) => setStart(v as Start)}
                className="gap-0"
              >
                {START.map((o) => (
                  <Label
                    key={o.value}
                    htmlFor={`start-${o.value}`}
                    className={`flex items-start gap-3 border-t py-3 ${o.value === "trial" ? "cursor-not-allowed opacity-50" : "cursor-pointer"}`}
                  >
                    <RadioGroupItem
                      id={`start-${o.value}`}
                      value={o.value}
                      disabled={o.value === "trial"}
                      className="mt-0.5"
                    />
                    <div className="flex flex-col gap-0.5">
                      <b>{o.label}</b>
                      <span className="text-[13px] font-normal text-muted-foreground">
                        {o.text}
                      </span>
                    </div>
                  </Label>
                ))}
              </RadioGroup>
              {start === "trial" && (
                <div className="mt-2 max-w-xs">
                  <FormField
                    name="trialEndsAt"
                    label="Trial ends on"
                    error={activate.error}
                  >
                    {(c) => (
                      <Input
                        {...c}
                        type="date"
                        value={trialEndsAt}
                        min={setup.validFrom}
                        max={setup.validUntil}
                        onChange={(e) => setTrialEndsAt(e.target.value)}
                      />
                    )}
                  </FormField>
                </div>
              )}
              {activate.isFailed && !activate.error?.details?.length && (
                <p className="mt-3 text-[13px] text-destructive">
                  {activate.message}
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card size="sm" className="min-w-0 flex-[1_1_260px]">
          <CardContent className="flex flex-col gap-2">
            <div className="mb-1 text-base font-bold">Checklist</div>
            <CheckItem done={detailsDone}>
              {detailsDone ? "Details complete" : "Details are incomplete"}
            </CheckItem>
            <CheckItem done={connected}>
              {connected
                ? "Database connected"
                : database
                  ? "Database not connected"
                  : "No database set"}
            </CheckItem>
            <CheckItem done={modulesDone}>
              {modulesDone ? "Modules chosen" : "No modules chosen"}
            </CheckItem>
            <CheckItem done={paymentDone}>
              {paymentDone
                ? "Payment verified"
                : payState === "pending"
                  ? "Payment waiting for verification"
                  : setup.payment.required
                    ? "Payment needed before activation"
                    : "No payment yet (optional)"}
            </CheckItem>
            {!paymentDone && (
              <Button
                variant="outline"
                size="sm"
                className="self-start"
                onClick={() => onEdit(2)}
              >
                Go to payment
              </Button>
            )}
            <div className="mt-2 border-t pt-2.5 text-xs text-muted-foreground">
              Activating creates the tables and the default forms. Then add
              Tenant Admins from the institution page.
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button variant="outline" onClick={onBack}>
          Back
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            {start === "draft"
              ? "Saved automatically at every step."
              : ready
                ? "You can start it now."
                : "Fix the checklist before you start it."}
          </span>
          {start === "draft" ? (
            <Link href={LIST} className={buttonVariants()}>
              Keep as draft
            </Link>
          ) : (
            <Button disabled={!ready || activate.isPending} onClick={startNow}>
              {activate.isPending
                ? "Starting..."
                : start === "trial"
                  ? "Start trial"
                  : "Activate institution"}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

// Step 3 of 3 (wireframe B4, review): the saved details, validity and modules, a checklist, and how
// the institution should start. Activation itself (creating its database tables) comes later.
const ReviewStep = (props: ReviewStepProps) => {
  const { modules } = useTenants();
  const { run } = modules;
  useEffect(() => {
    void run(props.draft.id);
  }, [props.draft.id, run]);

  if (modules.isFailed)
    return (
      <Card className="items-center gap-3 p-8 text-center">
        <p className="text-muted-foreground">
          {modules.message ?? "The review could not be loaded."}
        </p>
        <Button variant="outline" onClick={() => run(props.draft.id)}>
          Try again
        </Button>
      </Card>
    );
  if (!modules.data || modules.isPending) return <Skeleton className="h-96" />;
  return <ReviewForm {...props} setup={modules.data} />;
};

export default ReviewStep;
