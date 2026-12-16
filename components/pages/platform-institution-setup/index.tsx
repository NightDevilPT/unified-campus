"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useBreadcrumbLabel } from "@/components/context/breadcrumb-context";
import { useTenants } from "@/components/context/tenants-context";
import PageHeader from "@/components/layout/page-header";
import ModulesStep from "@/components/shared/modules-step";
import Stepper from "@/components/shared/stepper";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { TenantDraft } from "@/lib/tenants/types";
import DetailsStep from "./_components/details-step";
import PaymentStep from "./_components/payment-step";
import ReviewStep from "./_components/review-step";

const STEPS = [
  "Institution details",
  "Modules and validity",
  "Payment",
  "Review and activate",
];
const DESCRIPTIONS = [
  "Step 1 of 4. Basic details and the database connection.",
  "Step 2 of 4. Switch modules on or off. A module that is on gives the Tenant Admins full access to it.",
  "Step 3 of 4. Record what the institution paid. A verified payment sets how long access runs.",
  "Step 4 of 4. Check everything, then choose how to start.",
];
const LIST = "/platform/institutions";

// The add-institution wizard. Without `tenantId` it starts a new institution. With one it loads that
// draft and opens at the step where the user stopped (wizard_step), with the saved data in the form.
const PlatformInstitutionSetupPage = ({ tenantId }: { tenantId?: string }) => {
  const router = useRouter();
  const { draft: load } = useTenants();
  const [saved, setSaved] = useState<TenantDraft | null>(null);
  const [picked, setPicked] = useState<number | null>(null); // a step the user opened by hand

  const { run } = load;
  useEffect(() => {
    if (tenantId) void run(tenantId);
  }, [tenantId, run]);

  const draft = saved ?? (tenantId ? load.data : null);
  const live = !!draft && draft.status !== "draft";
  const reached = live
    ? 1
    : draft
      ? Math.min(Math.max(draft.wizardStep, 1), STEPS.length) - 1
      : 0;
  useBreadcrumbLabel(draft ? draft.name : "New institution");
  const paymentRequired = draft?.paymentRequired ?? false;
  const step = picked ?? (live ? 0 : reached);

  const onSaved = (next: TenantDraft) => {
    if (!tenantId) return router.replace(`${LIST}/${next.id}/setup`); // the saved draft now has its own address
    if (next.status !== "draft") return router.push(`${LIST}/${next.id}`);
    setSaved(next);
    setPicked(Math.min(next.wizardStep, STEPS.length) - 1);
  };

  // Step 2 is saved: the draft now waits at step 3.
  const onModulesSaved = () => {
    if (!draft) return;
    if (draft.status !== "draft") return router.push(`${LIST}/${draft.id}`);
    setSaved({ ...draft, wizardStep: Math.max(draft.wizardStep, 3) });
    setPicked(2);
  };

  const blocked =
    tenantId && !draft && !load.isPending && !load.isIdle
      ? (load.message ?? "This institution could not be loaded.")
      : null;
  // A live institution is edited with the same two forms; there is no review or activation for it.
  const editing = !!draft && draft.status !== "draft";
  const closed = draft && ["archived", "provisioning"].includes(draft.status);
  const steps = editing ? STEPS.slice(0, 2) : STEPS;
  const back = `${LIST}/${tenantId}`;

  return (
    <>
      <PageHeader
        title={editing ? `Edit ${draft.name}` : "Add institution"}
        description={
          editing
            ? "Change the details, the database or the modules and validity."
            : DESCRIPTIONS[step]
        }
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        {blocked || closed ? (
          <Card className="items-center gap-3 p-8 text-center">
            <p className="text-muted-foreground">
              {closed ? "This institution cannot be edited now." : blocked}
            </p>
            <Link
              href={LIST}
              className={buttonVariants({ variant: "outline" })}
            >
              Back to institutions
            </Link>
          </Card>
        ) : tenantId && !draft ? (
          <Skeleton className="h-96" />
        ) : (
          <>
            <Stepper
              steps={steps}
              current={step}
              reached={Math.max(reached, step)}
              onSelect={setPicked}
            />
            {step === 0 ? (
              <DetailsStep
                key={draft?.id ?? "new"}
                draft={draft}
                onSaved={onSaved}
                editing={editing}
              />
            ) : step === 1 && draft ? (
              <ModulesStep
                draft={draft}
                onBack={() => (editing ? router.push(back) : setPicked(0))}
                onSaved={onModulesSaved}
                editing={editing}
              />
            ) : step === 2 && draft && !editing ? (
              <PaymentStep
                draft={draft}
                required={paymentRequired}
                onBack={() => setPicked(1)}
                onNext={() => setPicked(3)}
              />
            ) : draft && !editing ? (
              <ReviewStep
                draft={draft}
                onBack={() => setPicked(2)}
                onEdit={setPicked}
              />
            ) : null}
          </>
        )}
      </div>
    </>
  );
};

export default PlatformInstitutionSetupPage;
