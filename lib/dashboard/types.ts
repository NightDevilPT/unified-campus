import type { PaymentsSummary } from "@/lib/payments/types";
import type { SubscriptionStatus, TenantSummary } from "@/lib/tenants/types";

// Everything the platform dashboard shows (wireframe B1). Counts only, never school records.
export type DashboardData = {
  institutions: { active: number; total: number };
  summary: TenantSummary; // expiring soon, paused
  payments: PaymentsSummary; // collected this month, payments to verify
  // Sums of the latest measurement of each institution; null until one was measured (see Phase 3).
  usage: {
    students: number;
    staffUsers: number;
    storageBytes: number;
    measured: number; // how many institutions were measured
  } | null;
  expiring: {
    tenantId: string;
    name: string;
    validUntil: string; // YYYY-MM-DD
    status: SubscriptionStatus;
    isTrial: boolean;
  }[];
  // The latest business events (payments and institutions; sign-ins are left out).
  activity: {
    id: number;
    module: string;
    action: string; // "payment.recorded"
    title: string; // "Payment recorded: Northfield Academy"
    at: string; // ISO time
  }[];
};

export const DASHBOARD_LIST_SIZE = 5;
