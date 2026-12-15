import { z } from "zod";
import { blankAsUndefined, optionalText, run } from "@/lib/tenants/validation";

// Shared by the API and the browser, so no config or server-only import here.
export const ADMIN_STATUSES = ["invited", "active", "disabled"] as const;

export const createAdminSchema = z.object({
  fullName: z
    .string("Enter the full name.")
    .trim()
    .min(2, "Enter the full name.")
    .max(100, "Use at most 100 characters."),
  email: z
    .email("Enter a valid email.")
    .trim()
    .toLowerCase()
    .max(200, "Use at most 200 characters."),
  phone: optionalText(30),
});
export type CreateAdminInput = z.infer<typeof createAdminSchema>;
export type CreateAdminBody = z.input<typeof createAdminSchema>;

// Row actions: disable and enable an account, email a password reset link (active admins), email the
// invite again (invited admins).
export const adminActionSchema = z.object({
  action: z.enum(
    ["disable", "enable", "reset_password", "resend_invite"],
    "Unknown action.",
  ),
});
export type AdminActionInput = z.infer<typeof adminActionSchema>;
export type AdminActionBody = z.input<typeof adminActionSchema>;

// Query string of GET /api/platform/admins. An empty value counts as "not set".
export const adminListSchema = z.object({
  search: optionalText(100),
  status: blankAsUndefined(z.enum(ADMIN_STATUSES, "Unknown status.")),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
export type AdminListInput = z.infer<typeof adminListSchema>;

export const parseCreateAdmin = (body: unknown) => run(createAdminSchema, body);
export const parseAdminAction = (body: unknown) => run(adminActionSchema, body);
export const parseAdminList = (query: unknown) => run(adminListSchema, query);
export const isAdminId = (value: string) => z.uuid().safeParse(value).success;
