"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import FormField from "@/components/shared/form-field";
import FormPanel from "@/components/shared/form-panel";
import InstitutionSelect from "@/components/shared/institution-select";
import type { SearchOption } from "@/components/shared/search-select";
import { Button } from "@/components/ui/button";
import type { TenantStatus } from "@/lib/tenants/types";

// Archived ones take no payments; a draft can take its first one once its dates are saved (step 2).
const PAYABLE: TenantStatus[] = ["draft", "active", "suspended"];

// "Record payment" from the platform-wide screen: a payment always belongs to one institution, so the
// user picks it first (by typing its name) and continues on that institution's payments tab (the one
// place payments are recorded).
const PickInstitution = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const router = useRouter();
  const [picked, setPicked] = useState<SearchOption | null>(null);

  return (
    <FormPanel
      title="Record payment"
      description="Choose the institution the payment is for. You continue on its payments tab."
      formId="pick-institution"
      onSubmit={(e) => {
        e.preventDefault();
        if (picked)
          router.push(`/platform/institutions/${picked.value}?tab=payments`);
      }}
      dialog={{ open, onOpenChange }}
      actions={
        <>
          <Button
            variant="outline"
            type="button"
            onClick={() => onOpenChange(false)}
          >
            Cancel
          </Button>
          <Button type="submit" form="pick-institution" disabled={!picked}>
            Continue
          </Button>
        </>
      }
    >
      <FormField name="institution" label="Institution">
        {(c) => (
          <InstitutionSelect
            id={c.id}
            value={picked}
            onChange={setPicked}
            statuses={PAYABLE}
          />
        )}
      </FormField>
    </FormPanel>
  );
};

export default PickInstitution;
