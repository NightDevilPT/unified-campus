"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useTenants } from "@/components/context/tenants-context";
import FormField from "@/components/shared/form-field";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { TenantDraft, TenantModulesSetup } from "@/lib/tenants/types";
import { formatDate } from "@/utils/date";

const FORM_ID = "institution-modules";
const TRIAL = [
  { value: "no", label: "No" },
  { value: "yes", label: "Yes" },
];

type ModulesStepProps = {
  draft: TenantDraft;
  onBack: () => void;
  onSaved: () => void;
  editing?: boolean; // a live institution: Cancel goes back to it and the button says Save changes
};

type Row = { enabled: boolean; override: string | null };

// The form, started from the saved values (or the defaults before step 2 was saved once).
const ModulesForm = ({
  draft,
  setup,
  onBack,
  onSaved,
  editing,
}: ModulesStepProps & { setup: TenantModulesSetup }) => {
  const { saveModules: save, reload } = useTenants();
  const [validFrom, setValidFrom] = useState(setup.validFrom);
  const [validUntil, setValidUntil] = useState(setup.validUntil);
  // Trial is switched off for now: the option is disabled and a saved trial is not kept.
  const [isTrial, setIsTrial] = useState(false);
  const [trialEndsAt, setTrialEndsAt] = useState(setup.trialEndsAt ?? "");
  const [rows, setRows] = useState<Row[]>(
    setup.modules.map((m) => ({
      enabled: m.enabled,
      override: m.validUntilOverride,
    })),
  );

  const change = (index: number, patch: Partial<Row>) =>
    setRows((all) => all.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  const on = rows.filter((r) => r.enabled).length;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const res = await save.run({
      id: draft.id,
      body: {
        validFrom,
        validUntil,
        isTrial,
        trialEndsAt: isTrial ? trialEndsAt || null : null,
        modules: setup.modules.map((m, i) => ({
          code: m.code,
          enabled: rows[i].enabled,
          validUntilOverride: rows[i].enabled ? rows[i].override : null,
        })),
      },
    });
    if (res.success) {
      reload(); // the list shows the modules and the validity of this draft
      onSaved();
    }
  };

  const details = save.error?.details;
  const modulesError = details?.find((d) => d.field === "modules")?.message;
  const general = save.isFailed && !details?.length ? save.message : null;

  return (
    <form
      id={FORM_ID}
      onSubmit={submit}
      noValidate
      className="flex flex-col gap-5"
    >
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[2_1_460px]">
          <CardContent className="flex flex-col gap-5">
            <div>
              <div className="text-base font-bold">Validity</div>
              <div className="mt-0.5 text-muted-foreground">
                Every module follows these dates unless you set a shorter date.
              </div>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
              <FormField name="validFrom" label="Valid from" error={save.error}>
                {(c) => (
                  <Input
                    {...c}
                    type="date"
                    value={validFrom}
                    onChange={(e) => setValidFrom(e.target.value)}
                  />
                )}
              </FormField>
              <FormField
                name="validUntil"
                label="Valid until"
                error={save.error}
              >
                {(c) => (
                  <Input
                    {...c}
                    type="date"
                    value={validUntil}
                    onChange={(e) => setValidUntil(e.target.value)}
                  />
                )}
              </FormField>
              <FormField
                name="isTrial"
                label="Start as trial"
                error={save.error}
                description="A trial has its own end date."
              >
                {(c) => (
                  <Select
                    value={isTrial ? "yes" : "no"}
                    onValueChange={(v) => v && setIsTrial(v === "yes")}
                    items={TRIAL}
                  >
                    <SelectTrigger
                      id={c.id}
                      className="w-full"
                      aria-invalid={c["aria-invalid"]}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TRIAL.map((t) => (
                        <SelectItem
                          key={t.value}
                          value={t.value}
                          disabled={t.value === "yes"}
                        >
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              {isTrial && (
                <FormField
                  name="trialEndsAt"
                  label="Trial ends on"
                  error={save.error}
                >
                  {(c) => (
                    <Input
                      {...c}
                      type="date"
                      value={trialEndsAt}
                      min={validFrom}
                      max={validUntil}
                      onChange={(e) => setTrialEndsAt(e.target.value)}
                    />
                  )}
                </FormField>
              )}
            </div>

            <div>
              <div className="text-base font-bold">Modules</div>
              <div className="mt-0.5 text-muted-foreground">
                On means full access for the Tenant Admins. Each module brings
                its own actions, shown on the right. The Tenant Admin decides
                which user gets which action.
              </div>
            </div>
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Module</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Enabled</TableHead>
                    <TableHead>Valid until</TableHead>
                    <TableHead>Tenant Admin gets (all of these)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {setup.modules.map((m, i) => {
                    const row = rows[i];
                    const rowError = details?.find(
                      (d) => d.field === `modules.${i}.validUntilOverride`,
                    )?.message;
                    return (
                      <TableRow key={m.code}>
                        <TableCell className="font-semibold">
                          {m.name}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {m.type === "core" ? "Core" : "Optional"}
                        </TableCell>
                        <TableCell>
                          <Switch
                            checked={row.enabled}
                            onCheckedChange={(v) =>
                              change(i, { enabled: v, override: null })
                            }
                            aria-label={`${m.name} enabled`}
                          />
                        </TableCell>
                        <TableCell>
                          {row.enabled ? (
                            <div className="flex flex-col gap-1">
                              <Input
                                type="date"
                                className="h-8 w-40"
                                aria-label={`${m.name} valid until`}
                                aria-invalid={!!rowError}
                                value={row.override ?? validUntil}
                                min={validFrom}
                                max={validUntil}
                                onChange={(e) =>
                                  change(i, {
                                    override:
                                      e.target.value &&
                                      e.target.value < validUntil
                                        ? e.target.value
                                        : null,
                                  })
                                }
                              />
                              {row.override && (
                                <span className="text-xs text-muted-foreground">
                                  Shorter than the institution
                                </span>
                              )}
                              {rowError && (
                                <span className="text-xs text-destructive">
                                  {rowError}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">
                              Not enabled
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="max-w-120 whitespace-normal">
                          {row.enabled && m.actions.length ? (
                            <div className="flex flex-wrap gap-1">
                              {m.actions.map((a) => (
                                <Badge key={a.code} variant="secondary">
                                  {a.name}
                                </Badge>
                              ))}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">
                              {row.enabled ? "No actions defined yet" : "-"}
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
            {modulesError && (
              <p className="text-[13px] text-destructive">{modulesError}</p>
            )}
            {general && (
              <p className="text-[13px] text-destructive">{general}</p>
            )}
          </CardContent>
        </Card>

        <Card size="sm" className="min-w-0 flex-[1_1_260px]">
          <CardContent className="flex flex-col gap-1.5 text-muted-foreground">
            <div className="mb-1 text-base font-bold text-foreground">
              Summary
            </div>
            <div>
              Modules on: {on} of {rows.length}
            </div>
            <div>Ends: {formatDate(validUntil)}</div>
            <div className="mt-2 border-t pt-2.5 text-xs">
              There are no plans. Access is the modules you switch on and the
              dates you set. After the end date the institution is blocked until
              a payment is recorded.
            </div>
            <div className="mt-2 border-t pt-2.5 text-xs">
              Actions per module come from the permission catalog. You do not
              pick actions here.
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" onClick={onBack}>
          {editing ? "Cancel" : "Back"}
        </Button>
        <div className="flex items-center gap-3">
          <span className="text-xs text-muted-foreground">
            {editing
              ? "Changes apply when saved."
              : "Saved automatically at every step."}
          </span>
          <Button type="submit" form={FORM_ID} disabled={save.isPending}>
            {save.isPending
              ? "Saving..."
              : editing
                ? "Save changes"
                : "Next: Review"}
          </Button>
        </div>
      </div>
    </form>
  );
};

// Step 2 of 3 (wireframe B4, modules): loads the saved values of this draft, then shows the form.
const ModulesStep = (props: ModulesStepProps) => {
  const { modules } = useTenants();
  const { run } = modules;
  useEffect(() => {
    void run(props.draft.id);
  }, [props.draft.id, run]);

  if (modules.isFailed)
    return (
      <Card className="items-center gap-3 p-8 text-center">
        <p className="text-muted-foreground">
          {modules.message ?? "The modules could not be loaded."}
        </p>
        <Button variant="outline" onClick={() => run(props.draft.id)}>
          Try again
        </Button>
      </Card>
    );
  if (!modules.data || modules.isPending) return <Skeleton className="h-96" />;
  return <ModulesForm {...props} setup={modules.data} />;
};

export default ModulesStep;
