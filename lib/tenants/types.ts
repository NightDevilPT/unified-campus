// Types of the tenants (institutions) feature. `import type` from the browser too.
export type TenantStatus =
  "draft" | "provisioning" | "active" | "suspended" | "archived";
export type InstitutionType = "school" | "college" | "coaching" | "other";
export type SubscriptionStatus =
  "trial" | "active" | "expired" | "suspended" | "cancelled";
export type DbHealth = "unknown" | "connected" | "unreachable";

// One row of the institutions list. Never carries the database URL.
export type TenantListItem = {
  id: string;
  name: string;
  slug: string;
  institutionType: InstitutionType;
  status: TenantStatus;
  subscription: {
    status: SubscriptionStatus;
    isTrial: boolean;
    validUntil: string;
  } | null; // validUntil is YYYY-MM-DD
  modulesEnabled: number;
  databaseHealth: DbHealth | null;
};

// The four cards above the list.
export type TenantSummary = {
  active: number; // institutions with status active
  onTrial: number; // subscriptions on trial
  expiringSoon: number; // active subscriptions ending within EXPIRING_DAYS days
  paused: number; // expired or suspended subscriptions
};

export const EXPIRING_DAYS = 30;
