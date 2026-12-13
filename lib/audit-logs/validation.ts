import { z } from "zod";
import { blankAsUndefined, run } from "@/lib/tenants/validation";
import { AUDIT_MODULES } from "./types";

// Query string of GET /api/platform/audit-logs. `from` and `to` are whole days ("YYYY-MM-DD").
export const auditLogListSchema = z.object({
  module: blankAsUndefined(z.enum(AUDIT_MODULES)),
  result: blankAsUndefined(z.enum(["success", "failed"])),
  from: blankAsUndefined(z.iso.date("Enter a valid date.")),
  to: blankAsUndefined(z.iso.date("Enter a valid date.")),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export type AuditLogListInput = z.infer<typeof auditLogListSchema>;
export const parseAuditLogList = (query: unknown) =>
  run(auditLogListSchema, query);
