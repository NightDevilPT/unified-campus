"use client";

import { Building2 } from "lucide-react";
import { useState } from "react";
import PageHeader from "@/components/layout/page-header";
import FormField from "@/components/shared/form-field";
import ModulesStep from "@/components/shared/modules-step";
import InstitutionSelect from "@/components/shared/institution-select";
import type { SearchOption } from "@/components/shared/search-select";
import StatusPage from "@/components/shared/status-page";
import type { TenantStatus } from "@/lib/tenants/types";

// Institutions whose modules can be changed here: live ones. A draft is still in its setup wizard.
const LIVE: TenantStatus[] = ["active", "suspended"];

// Turn modules on or off for one institution and set how long each is valid (wireframe: Module management).
// The form is the one of the setup wizard (step 2) in its "editing" mode.
const PlatformModulesPage = () => {
  const [picked, setPicked] = useState<SearchOption | null>(null);
  const [round, setRound] = useState(0); // a new value remounts the form after a save, so it shows what is stored

  return (
    <>
      <PageHeader
        title="Module management"
        description="Turn modules on or off for one institution and set how long each is valid."
      />
      <div className="flex flex-col gap-5 px-5 py-6">
        <div className="max-w-80">
          <FormField name="institution" label="Institution">
            {(c) => (
              <InstitutionSelect
                id={c.id}
                value={picked}
                onChange={setPicked}
                statuses={LIVE}
                emptyText="No live institution found"
              />
            )}
          </FormField>
        </div>
        {picked ? (
          <ModulesStep
            key={`${picked.value}-${round}`}
            draft={{ id: picked.value }}
            editing
            onBack={() => setRound((r) => r + 1)}
            onSaved={() => undefined} // the form stays and shows "Saved"
          />
        ) : (
          <StatusPage
            className="min-h-110 p-0"
            icon={<Building2 />}
            code="CHOOSE ONE"
            title="Choose an institution"
            description="Search by name above to see and change its modules."
            actions={null}
          />
        )}
      </div>
    </>
  );
};

export default PlatformModulesPage;
