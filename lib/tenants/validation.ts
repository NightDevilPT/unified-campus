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

// Query string of GET /api/platform/tenants. An empty value counts as "not set".
export const tenantListSchema = z.object({
  search: z
    .string()
    .trim()
    .max(100, "Use at most 100 characters.")
    .optional()
    .transform((v) => v || undefined),
  status: z
    .enum(TENANT_STATUSES, "Unknown status.")
    .optional()
    .or(z.literal("").transform(() => undefined)),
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
