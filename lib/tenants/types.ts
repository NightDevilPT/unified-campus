import type { PaymentState } from "@/lib/payments/types";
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
  payment: PaymentState; // paid, pending or unpaid (see lib/payments)
  databaseHealth: DbHealth | null;
  logoUrl: string | null; // a signed link that works for a few minutes
};

// The four cards above the list.
export type TenantSummary = {
  active: number; // institutions with status active
  onTrial: number; // subscriptions on trial
  expiringSoon: number; // active subscriptions ending within EXPIRING_DAYS days
  paused: number; // expired or suspended subscriptions
};

export const EXPIRING_DAYS = 30;

// An institution as the setup wizard needs it. The database URL is never part of it: only the host.
export type TenantDraft = {
  id: string;
  name: string;
  slug: string;
  institutionType: InstitutionType;
  contactEmail: string | null;
  contactPhone: string | null;
  city: string | null;
  status: TenantStatus;
  wizardStep: number; // the step the user should open next (1 to 4)
  paymentRequired: boolean; // the platform needs a verified payment before activation
  database: {
    host: string | null;
    health: DbHealth;
    lastError: string | null;
  } | null;
  logo: { url: string; fileName: string } | null; // url is a signed link that works for a few minutes
};

export type ConnectionResult = { connected: boolean; message: string };

// Step 2 of the wizard: the validity dates and the modules. Dates are "YYYY-MM-DD".
export type TenantModuleRow = {
  code: string;
  name: string;
  type: "core" | "optional";
  enabled: boolean;
  validUntilOverride: string | null; // a shorter end date for this module only
  actions: { code: string; name: string }[]; // what the Tenant Admins get when it is on
};

export type TenantModulesSetup = {
  validFrom: string;
  validUntil: string;
  isTrial: boolean;
  trialEndsAt: string | null;
  modules: TenantModuleRow[];
  saved: boolean;
  // Payment of this institution: `required` is the platform setting (PAYMENT_REQUIRED_TO_ACTIVATE).
  payment: { required: boolean; state: PaymentState }; // false until step 2 is saved once: the values are then the defaults
};

// The detail page of one institution (wireframe B5, overview). Never carries the database URL.
export type TenantOverview = {
  id: string;
  name: string;
  slug: string;
  institutionType: InstitutionType;
  status: TenantStatus;
  statusReason: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  city: string | null;
  createdAt: string; // ISO time
  activatedAt: string | null;
  logoUrl: string | null; // a signed link that works for a few minutes
  database: { host: string | null; health: DbHealth } | null;
  subscription: {
    status: SubscriptionStatus;
    isTrial: boolean;
    validFrom: string; // YYYY-MM-DD
    validUntil: string;
    trialEndsAt: string | null;
  } | null;
  payment: { state: PaymentState; pendingCount: number }; // see lib/payments
  modulesEnabled: number;
  modulesTotal: number;
  activity: { message: string; at: string }[]; // the latest audit rows of this institution
};
