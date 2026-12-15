// Types of the audit log screen. `import type` from the browser too.
export type AuditLogRow = {
  id: number;
  occurredAt: string; // ISO date and time
  module: string; // auth, tenant, payment
  action: string; // "payment.verified"
  result: "success" | "failed";
  actorName: string | null; // null: the system or an unknown user
  tenantId: string | null;
  tenantName: string | null;
  message: string; // the sentence, with "You" when the viewer did it
  ip: string | null;
};

// The areas the filter offers (the part of the action before the dot).
export const AUDIT_MODULES = ["auth", "tenant", "payment", "admin"] as const;
