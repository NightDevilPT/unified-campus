import { z } from "zod";
import type { Parsed } from "@/lib/platform-auth/types";

// Shared by the API and the browser, so no config or server-only import here.
export const TENANT_STATUSES = [
  "draft",
  "provisioning",
  "active",
  "suspended",
  "archived",
] as const;
export const MAX_PAGE_SIZE = 100;
export const DEFAULT_PAGE_SIZE = 25;

// A query-string field that may be left empty: "" counts as "not set". Shared by the list schemas.
export const blankAsUndefined = <T extends z.ZodType>(schema: T) =>
  schema.optional().or(z.literal("").transform(() => undefined));

// Query string of GET /api/platform/tenants. An empty value counts as "not set".
export const tenantListSchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, "Use at most 100 characters.")
    .optional()
    .transform((v) => v || undefined),
  status: blankAsUndefined(z.enum(TENANT_STATUSES, "Unknown status.")),
  page: z.coerce
    .number("Page must be a number.")
    .int()
    .min(1, "Page starts at 1.")
    .default(1),
  pageSize: z.coerce
    .number("Page size must be a number.")
    .int()
    .min(1, "Use 1 to 100.")
    .max(MAX_PAGE_SIZE, "Use 1 to 100.")
    .default(DEFAULT_PAGE_SIZE),
});

export type TenantListInput = z.infer<typeof tenantListSchema>;

export const parseTenantList = (query: unknown): Parsed<TenantListInput> => {
  const result = tenantListSchema.safeParse(query);
  if (result.success) return { ok: true, value: result.data };
  const seen = new Set<string>();
  const errors = result.error.issues
    .map((i) => ({ field: i.path.join(".") || "query", message: i.message }))
    .filter((e) => !seen.has(e.field) && seen.add(e.field));
  return { ok: false, errors };
};

// ---- Setup wizard, step 1 -------------------------------------------------------------------------

// Words that would clash with a route or a role. Slugs become part of the institution's web address.
export const RESERVED_SLUGS = [
  "super-admin",
  "admin",
  "api",
  "login",
  "logout",
  "tenant",
  "platform",
  "auth",
  "www",
  "app",
  "static",
  "health",
  "session-expired",
];
export const INSTITUTION_TYPES = [
  "school",
  "college",
  "coaching",
  "other",
] as const;

const SLUG_MESSAGE =
  "Use 3 to 40 lowercase letters, numbers or hyphens. Start and end with a letter or number.";

export const slugSchema = z
  .string("Enter a URL slug.")
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/, SLUG_MESSAGE)
  .refine(
    (slug) => !RESERVED_SLUGS.includes(slug),
    "This slug is reserved. Choose another.",
  );

// A PostgreSQL address with a host. The password stays inside the string and is never echoed.
export const databaseUrlSchema = z
  .string("Enter the database URL.")
  .trim()
  .min(1, "Enter the database URL.")
  .max(2000, "The database URL is too long.")
  .refine(
    (value) => /^postgres(ql)?:\/\//i.test(value),
    "The URL must start with postgresql://",
  )
  .refine((value) => {
    try {
      return !!new URL(value).hostname;
    } catch {
      return false;
    }
  }, "The URL is not valid. Use postgresql://user:password@host:5432/database");

export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .optional()
    .transform((v) => (v === undefined ? undefined : v || null)); // empty text clears the field

const detailsShape = {
  name: z
    .string("Enter the institution name.")
    .trim()
    .min(2, "Enter the institution name.")
    .max(120, "Use at most 120 characters."),
  institutionType: z.enum(INSTITUTION_TYPES, "Choose a type."),
  contactEmail: z
    .string("Enter a contact email.")
    .trim()
    .toLowerCase()
    .pipe(
      z
        .email("Enter a valid email address.")
        .max(254, "Enter a valid email address."),
    ),
  contactPhone: optionalText(30).refine(
    (v) => !v || /^[0-9+()\-\s]{6,30}$/.test(v),
    "Enter a valid phone number.",
  ),
  city: optionalText(80),
  databaseUrl: databaseUrlSchema,
};

// Create (step 1 "Next" on a new institution): everything but phone and city is required.
export const createTenantSchema = z.object({
  slug: slugSchema,
  ...detailsShape,
});
// Edit a draft: any field may be sent; the slug cannot change and so is not accepted.
export const updateTenantSchema = z.object(detailsShape).partial();

export const slugCheckSchema = z.object({ slug: slugSchema });
export const testConnectionSchema = z.object({
  databaseUrl: databaseUrlSchema,
});

export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type UpdateTenantInput = z.infer<typeof updateTenantSchema>;
// What the browser sends (before the schema trims and cleans it).
export type CreateTenantBody = z.input<typeof createTenantSchema>;
export type UpdateTenantBody = z.input<typeof updateTenantSchema>;

export const run = <T>(schema: z.ZodType<T>, body: unknown): Parsed<T> => {
  const result = schema.safeParse(body);
  if (result.success) return { ok: true, value: result.data };
  const seen = new Set<string>();
  const errors = result.error.issues
    .map((i) => ({ field: i.path.join(".") || "body", message: i.message }))
    .filter((e) => !seen.has(e.field) && seen.add(e.field));
  return { ok: false, errors };
};

export const parseCreateTenant = (body: unknown) =>
  run(createTenantSchema, body);
export const parseUpdateTenant = (body: unknown) => {
  const parsed = run(updateTenantSchema, body);
  // The slug is the institution's address: say so instead of ignoring it silently.
  if (parsed.ok && body && typeof body === "object" && "slug" in body) {
    return {
      ok: false,
      errors: [
        {
          field: "slug",
          message: "The slug cannot be changed after creation.",
        },
      ],
    } as Parsed<UpdateTenantInput>;
  }
  return parsed;
};
export const parseSlugCheck = (query: unknown) => run(slugCheckSchema, query);
export const parseTestConnection = (body: unknown) =>
  run(testConnectionSchema, body);

// Ids are UUIDs: anything else cannot be a tenant, so the route answers 404 without asking the database.
export const isTenantId = (value: string) => z.uuid().safeParse(value).success;

// Step 2: validity dates and modules. Dates are "YYYY-MM-DD" and compare as text.
const day = z.iso.date("Enter a valid date.");

export const saveModulesSchema = z
  .object({
    validFrom: day,
    validUntil: day,
    isTrial: z.boolean(),
    trialEndsAt: day.nullish(),
    modules: z
      .array(
        z.object({
          code: z.string().min(1).max(60),
          enabled: z.boolean(),
          validUntilOverride: day.nullish(),
        }),
      )
      .max(100),
  })
  .superRefine((v, ctx) => {
    const add = (path: (string | number)[], message: string) =>
      ctx.addIssue({ code: "custom", path, message });
    if (
      !day.safeParse(v.validFrom).success ||
      !day.safeParse(v.validUntil).success
    )
      return; // the date fields already show their own error
    if (v.validUntil < v.validFrom)
      add(["validUntil"], "The end date cannot be before the start date.");
    if (v.isTrial) {
      if (!v.trialEndsAt) add(["trialEndsAt"], "Enter the trial end date.");
      else if (v.trialEndsAt < v.validFrom || v.trialEndsAt > v.validUntil)
        add(["trialEndsAt"], "The trial must end within the validity dates.");
    }
    v.modules.forEach((m, i) => {
      if (!m.enabled || !m.validUntilOverride) return;
      if (
        m.validUntilOverride < v.validFrom ||
        m.validUntilOverride > v.validUntil
      )
        add(
          ["modules", i, "validUntilOverride"],
          "Use a date inside the validity dates.",
        );
    });
    if (!v.modules.some((m) => m.enabled))
      add(["modules"], "Switch on at least one module.");
    if (new Set(v.modules.map((m) => m.code)).size !== v.modules.length)
      add(["modules"], "A module is listed twice.");
  });

export type SaveModulesInput = z.infer<typeof saveModulesSchema>;
export type SaveModulesBody = z.input<typeof saveModulesSchema>;

export const parseSaveModules = (body: unknown) => run(saveModulesSchema, body);

// Step 3: how the institution starts. A trial needs its end date.
export const activateTenantSchema = z
  .object({
    start: z.enum(["activate", "trial"], "Choose how to start."),
    trialEndsAt: day.nullish(),
  })
  .superRefine((v, ctx) => {
    if (v.start === "trial" && !v.trialEndsAt)
      ctx.addIssue({
        code: "custom",
        path: ["trialEndsAt"],
        message: "Enter the trial end date.",
      });
  });

export type ActivateTenantInput = z.infer<typeof activateTenantSchema>;
export type ActivateTenantBody = z.input<typeof activateTenantSchema>;

export const parseActivateTenant = (body: unknown) =>
  run(activateTenantSchema, body);

// Suspend (with the reason, shown to the Super Admin) or resume an institution.
export const tenantStatusSchema = z
  .object({
    action: z.enum(["suspend", "resume"], "Choose suspend or resume."),
    reason: optionalText(200),
  })
  .superRefine((v, ctx) => {
    if (v.action === "suspend" && (v.reason?.length ?? 0) < 3)
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Say why it is suspended (at least 3 characters).",
      });
  });
export type TenantStatusInput = z.infer<typeof tenantStatusSchema>;
export type TenantStatusBody = z.input<typeof tenantStatusSchema>;
export const parseTenantStatus = (body: unknown) =>
  run(tenantStatusSchema, body);
