"use client";

import { CircleAlert, CircleCheck, RefreshCw, Upload } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import { useTenants } from "@/components/context/tenants-context";
import FormField from "@/components/shared/form-field";
import InstitutionAvatar from "@/components/shared/institution-avatar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { FILE_RULES } from "@/utils/file";
import type { InstitutionType, TenantDraft } from "@/lib/tenants/types";
import { cn } from "@/lib/utils";

const FORM_ID = "institution-details";
const TYPES = [
  { value: "school", label: "School" },
  { value: "college", label: "College" },
  { value: "coaching", label: "Tuition or coaching" },
  { value: "other", label: "Other" },
];

type DetailsStepProps = {
  draft: TenantDraft | null; // null: a new institution
  onSaved: (draft: TenantDraft) => void;
  editing?: boolean; // a live institution: Cancel goes back to it and the button says Save changes
};

// Step 1 of 3 (wireframe B4): details and the database. Used for a new institution and to edit a draft.
const DetailsStep = ({ draft, onSaved, editing }: DetailsStepProps) => {
  const { list, checkSlug, testConnection } = useTenants();
  const save = draft ? list.actions.update : list.actions.create;
  const [name, setName] = useState(draft?.name ?? "");
  const [institutionType, setType] = useState<InstitutionType>(
    draft?.institutionType ?? "school",
  );
  const [slug, setSlug] = useState(draft?.slug ?? "");
  const [contactEmail, setEmail] = useState(draft?.contactEmail ?? "");
  const [contactPhone, setPhone] = useState(draft?.contactPhone ?? "");
  const [city, setCity] = useState(draft?.city ?? "");
  const [databaseUrl, setUrl] = useState("");
  const [checkedSlug, setCheckedSlug] = useState("");
  const [logo, setLogo] = useState<{ file: File; url: string } | null>(null);
  const [logoProblem, setLogoProblem] = useState<string | null>(null);

  // A picked file shows at once from the browser (a blob link, released when it is replaced); a saved logo comes as a signed link.
  useEffect(
    () => () => {
      if (logo) URL.revokeObjectURL(logo.url);
    },
    [logo],
  );
  const preview = logo?.url ?? draft?.logo?.url ?? null;
  const logoError = save.error?.details?.find(
    (d) => d.field === "logo",
  )?.message;

  // The server checks the real file; this only tells the user at once about the obvious problems.
  const pickLogo = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    e.target.value = ""; // picking the same file again must fire again
    if (!file) return;
    if (!FILE_RULES.logo.types.includes(file.type))
      return setLogoProblem(
        `This file type is not allowed. Use ${FILE_RULES.logo.label}.`,
      );
    if (file.size > FILE_RULES.logo.maxBytes)
      return setLogoProblem(
        `The file is too big. Use ${FILE_RULES.logo.label}.`,
      );
    setLogoProblem(null);
    setLogo({ file, url: URL.createObjectURL(file) });
  };

  // The slug is checked 400 ms after the last key. A saved draft keeps its slug, so it is not checked.
  const { run: runCheck } = checkSlug;
  useEffect(() => {
    if (draft || slug.length < 3) return;
    const timer = setTimeout(() => {
      setCheckedSlug(slug);
      void runCheck({ slug });
    }, 400);
    return () => clearTimeout(timer);
  }, [slug, draft, runCheck]);

  const slugHint = (() => {
    if (draft) return "The slug cannot be changed after creation.";
    if (slug !== checkedSlug) return "Lowercase letters, numbers and hyphens.";
    if (checkSlug.isPending) return "Checking...";
    if (checkSlug.isFailed) return null; // the field error shows the reason
    return checkSlug.data?.available
      ? "Available. Checked against existing institutions."
      : "This slug is already taken.";
  })();

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const details = {
      name,
      institutionType,
      contactEmail,
      contactPhone,
      city,
      ...(databaseUrl ? { databaseUrl } : {}),
      logo: logo?.file ?? null, // sent only when a new file was picked
    };
    const res = draft
      ? await list.actions.update.run({ id: draft.id, body: details })
      : await list.actions.create.run({
          slug,
          ...details,
          databaseUrl,
        });
    if (res.success) {
      setLogo(null); // it is saved now: the next save must not send it again
      onSaved(res.data as TenantDraft);
    }
  };

  const test = testConnection.data;
  const saved = draft?.database;
  const general =
    save.isFailed && !save.error?.details?.length ? save.message : null;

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
              <div className="text-base font-bold">Institution details</div>
              <div className="mt-0.5 text-muted-foreground">
                The slug becomes the institution&apos;s web address and cannot
                be changed later.
              </div>
            </div>

            <div>
              <div className="mb-2 font-semibold">Institution logo</div>
              <div className="flex flex-wrap items-center gap-4">
                <InstitutionAvatar
                  type={institutionType}
                  src={preview}
                  className="size-18 rounded-xl after:rounded-xl"
                />
                <Label className="flex flex-[1_1_280px] cursor-pointer items-center gap-3 rounded-lg border border-dashed p-4 text-muted-foreground hover:bg-muted/50">
                  <Upload className="size-4.5" />
                  <div>
                    <div className="font-semibold text-foreground">
                      {logo
                        ? logo.file.name
                        : (draft?.logo?.fileName ?? "Upload logo")}
                    </div>
                    <div className="text-xs">
                      PNG, JPG or SVG. Square works best. Optional.
                    </div>
                  </div>
                  <Input
                    type="file"
                    accept={FILE_RULES.logo.types.join(",")}
                    className="sr-only"
                    onChange={pickLogo}
                  />
                </Label>
                {logo && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setLogo(null)}
                  >
                    Remove
                  </Button>
                )}
              </div>
              {(logoProblem ?? logoError) && (
                <p className="mt-2 text-[13px] text-destructive">
                  {logoProblem ?? logoError}
                </p>
              )}
            </div>

            <FieldGroup className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-4">
              <FormField
                name="name"
                label="Institution name"
                error={save.error}
              >
                {(c) => (
                  <Input
                    {...c}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Northfield Academy"
                  />
                )}
              </FormField>
              <FormField
                name="institutionType"
                label="Type"
                error={save.error}
                description="School, college, tuition or coaching, or other."
              >
                {(c) => (
                  <Select
                    value={institutionType}
                    onValueChange={(v) => v && setType(v as InstitutionType)}
                    items={TYPES}
                  >
                    <SelectTrigger
                      id={c.id}
                      className="w-full"
                      aria-invalid={c["aria-invalid"]}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {TYPES.map((t) => (
                        <SelectItem key={t.value} value={t.value}>
                          {t.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <FormField
                name="slug"
                label="URL slug"
                error={checkSlug.error ?? save.error}
                description={slugHint ?? undefined}
              >
                {(c) => (
                  <Input
                    {...c}
                    value={slug}
                    readOnly={!!draft}
                    onChange={(e) => setSlug(e.target.value.toLowerCase())}
                    placeholder="northfield"
                    autoComplete="off"
                  />
                )}
              </FormField>
              <FormField
                name="contactEmail"
                label="Contact email"
                error={save.error}
                description="For billing and platform messages."
              >
                {(c) => (
                  <Input
                    {...c}
                    type="email"
                    value={contactEmail}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="office@northfield.example"
                  />
                )}
              </FormField>
              <FormField
                name="contactPhone"
                label="Contact phone"
                error={save.error}
                description="Optional."
              >
                {(c) => (
                  <Input
                    {...c}
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+00 00000 00000"
                  />
                )}
              </FormField>
              <FormField
                name="city"
                label="City"
                error={save.error}
                description="Optional."
              >
                {(c) => (
                  <Input
                    {...c}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City name"
                  />
                )}
              </FormField>
            </FieldGroup>

            <div className="rounded-lg bg-muted px-4 py-3 text-[13px]">
              Web address preview: <b>/tenant/{slug || "your-slug"}</b>
            </div>

            <div>
              <div className="text-base font-bold">Database</div>
              <div className="mt-0.5 text-muted-foreground">
                Each institution connects through its own database URL. Isolated
                databases can be added later.
              </div>
            </div>
            <div className="flex flex-wrap items-start gap-4">
              <div className="min-w-0 flex-[1_1_360px]">
                <FormField
                  name="databaseUrl"
                  label="Database URL"
                  error={testConnection.error ?? save.error}
                  description={
                    saved
                      ? `Saved for ${saved.host ?? "this host"}. Paste a new URL to replace it. It cannot be viewed again.`
                      : "Encrypted when saved. It cannot be viewed again, only replaced."
                  }
                >
                  {(c) => (
                    <Input
                      {...c}
                      value={databaseUrl}
                      onChange={(e) => {
                        setUrl(e.target.value);
                        // an old "Enter the database URL." must not stay after typing
                        if (save.error) save.reset();
                        if (testConnection.error) testConnection.reset();
                      }}
                      placeholder="postgresql://user:password@host:5432/northfield"
                      autoComplete="off"
                      spellCheck={false}
                    />
                  )}
                </FormField>
              </div>
              <Button
                type="button"
                variant="outline"
                className="mt-6.5"
                disabled={!databaseUrl || testConnection.isPending}
                onClick={() => testConnection.run(databaseUrl)}
              >
                <RefreshCw
                  data-icon="inline-start"
                  className={cn(testConnection.isPending && "animate-spin")}
                />
                {testConnection.isPending ? "Testing..." : "Test connection"}
              </Button>
            </div>
            {test ? (
              <p
                className={cn(
                  "flex items-center gap-2 text-[13px]",
                  test.connected ? "text-muted-foreground" : "text-destructive",
                )}
              >
                {test.connected ? (
                  <CircleCheck className="size-4 text-primary" />
                ) : (
                  <CircleAlert className="size-4" />
                )}
                {test.message}
              </p>
            ) : (
              saved && (
                <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
                  {saved.health === "connected" ? (
                    <CircleCheck className="size-4 text-primary" />
                  ) : (
                    <CircleAlert className="size-4" />
                  )}
                  {saved.health === "connected"
                    ? "The saved database connects."
                    : (saved.lastError ??
                      "The saved database has not been tested.")}
                </p>
              )
            )}
            {general && (
              <p className="text-[13px] text-destructive">{general}</p>
            )}
          </CardContent>
        </Card>

        <Card size="sm" className="min-w-0 flex-[1_1_260px]">
          <CardContent className="flex flex-col gap-2 text-muted-foreground">
            <div className="mb-1 text-base font-bold text-foreground">
              What happens next
            </div>
            <div>2. Switch on modules and choose what each can do.</div>
            <div>3. Review, then activate or start a trial.</div>
            <div>
              After activation, add the Tenant Admins from the institution page.
            </div>
            <div className="mt-2 border-t pt-2.5 text-xs">
              The institution stays in Draft until you activate it.
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={
            editing && draft
              ? `/platform/institutions/${draft.id}`
              : "/platform/institutions"
          }
          className={buttonVariants({ variant: "outline" })}
        >
          Cancel
        </Link>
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
                : "Next: Modules and validity"}
          </Button>
        </div>
      </div>
    </form>
  );
};

export default DetailsStep;
