"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import FormPanel from "@/components/shared/form-panel";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useApiResource, type ListFilters } from "@/hooks/use-api";
import { api } from "@/lib/services/api/api.service";
import type { TenantListItem } from "@/lib/tenants/types";

// "Record payment" from the platform-wide screen: a payment always belongs to one institution, so the
// user picks it first and continues on that institution's payments tab (the one place payments are
// recorded).
const PickInstitution = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const router = useRouter();
  const [id, setId] = useState("");
  // The institutions to choose from (one page of 100 is plenty for a picker).
  const institutions = useApiResource<
    TenantListItem,
    ListFilters,
    Record<string, never>
  >({
    filters: { page: 1, pageSize: 100 },
    list: (filters, signal) =>
      api.list<TenantListItem>("/api/platform/tenants", {
        params: filters,
        signal,
      }),
  });
  // Archived ones take no payments; a draft needs its validity dates first (step 2).
  const items = institutions.items.filter((t) => t.status !== "archived");

  return (
    <FormPanel
      title="Record payment"
      description="Choose the institution the payment is for. You continue on its payments tab."
      formId="pick-institution"
      onSubmit={(e) => {
        e.preventDefault();
        if (id) router.push(`/platform/institutions/${id}?tab=payments`);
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
          <Button type="submit" form="pick-institution" disabled={!id}>
            Continue
          </Button>
        </>
      }
    >
      <Select
        value={id}
        onValueChange={(v) => setId(v ?? "")}
        items={items.map((t) => ({ value: t.id, label: t.name }))}
      >
        <SelectTrigger className="w-full" aria-label="Institution">
          <SelectValue placeholder="Choose an institution" />
        </SelectTrigger>
        <SelectContent>
          {items.map((t) => (
            <SelectItem key={t.id} value={t.id}>
              {t.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </FormPanel>
  );
};

export default PickInstitution;
