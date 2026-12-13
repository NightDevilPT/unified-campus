import type { InstitutionType, TenantStatus } from "@/lib/tenants/types";

// Types of the payments feature. `import type` from the browser too.
export type PaymentMethod =
  "cash" | "bank_transfer" | "upi" | "cheque" | "other";
export type PaymentStatus = "pending" | "verified" | "void";

// One payment as the screens see it. Money is text ("12000.00") so no digit is lost.
export type PaymentView = {
  id: string;
  amount: string;
  currency: string;
  method: PaymentMethod;
  referenceNo: string | null;
  paidOn: string; // "YYYY-MM-DD"
  periodFrom: string;
  periodTo: string;
  status: PaymentStatus;
  notes: string | null;
  proof: { fileName: string; url: string } | null; // a link that works for a few minutes
  recordedAt: string | null;
  verifiedAt: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  // Only on a verified payment in the list: where "Access until" would go if it were voided.
  // `noSavedDate`: no earlier date was saved (the payment was verified before that existed), so it would not move.
  onVoid: { validUntil: string; noSavedDate: boolean } | null;
};

// "paid": a verified payment exists; "pending": only waiting ones; "unpaid": none.
export type PaymentState = "paid" | "pending" | "unpaid";

// What a payment did to the institution's validity (shown after verify and record-and-verify).
export type PaymentResult = {
  payment: PaymentView;
  validUntil: string; // the subscription's end date after this change
};

// A payment in the platform-wide list: the payment and the institution it belongs to.
export type PlatformPaymentRow = PaymentView & {
  tenantId: string;
  tenantName: string;
};

// One payment with the few facts the payment page shows about its institution and who handled it.
export type PaymentDetail = PaymentView & {
  tenant: {
    id: string;
    name: string;
    slug: string;
    institutionType: InstitutionType;
    status: TenantStatus;
  };
  recordedBy: string | null; // names of the people
  verifiedBy: string | null;
};

// The four cards above the platform-wide list.
export type PaymentsSummary = {
  collectedThisMonth: { amount: string; currency: string };
  dueSoon: number; // active subscriptions ending within DUE_SOON_DAYS days
  pendingVerification: number;
  blocked: number; // expired or suspended subscriptions
};

export const DUE_SOON_DAYS = 30;
