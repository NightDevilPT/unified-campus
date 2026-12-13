import { z } from "zod";
import { blankAsUndefined, run } from "@/lib/tenants/validation";

// Shared by the API and the browser, so no config or server-only import here.
export const PAYMENT_METHODS = [
  "cash",
  "bank_transfer",
  "upi",
  "cheque",
  "other",
] as const;

const day = z.iso.date("Enter a valid date.");
// A form field that may be left empty counts as "not set".
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Use at most ${max} characters.`)
    .optional()
    .transform((v) => v || undefined);

// The fields of a payment. The record form arrives as multipart (it can carry the proof file), so every
// value is text.
const paymentFields = z.object({
  amount: z
    .string("Enter the amount.")
    .trim()
    .regex(/^\d{1,10}(\.\d{1,2})?$/, "Enter an amount like 12000 or 12000.50.")
    .refine((v) => Number(v) > 0, "The amount must be more than 0."),
  method: z.enum(PAYMENT_METHODS, "Choose how it was paid."),
  referenceNo: optionalText(100),
  paidOn: day,
  periodFrom: day,
  periodTo: day,
  notes: optionalText(500),
});

// Rules that need two fields together.
const checkPayment = (
  v: {
    periodFrom: string;
    periodTo: string;
    referenceNo?: string;
    method: string;
  },
  ctx: z.RefinementCtx,
) => {
  if (v.periodFrom && v.periodTo && v.periodTo <= v.periodFrom)
    ctx.addIssue({
      code: "custom",
      path: ["periodTo"],
      message: "The period must end after it starts.",
    });
  if (!v.referenceNo && ["bank_transfer", "upi", "cheque"].includes(v.method))
    ctx.addIssue({
      code: "custom",
      path: ["referenceNo"],
      message: "Enter the transaction or cheque number.",
    });
};

export const recordPaymentSchema = paymentFields
  .extend({
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z]{3}$/, "Use a 3 letter code such as INR.")
      .default("INR"),
    // true: verify at once (one admin records and verifies). false: it waits for a verify.
    verify: z
      .enum(["true", "false"])
      .default("false")
      .transform((v) => v === "true"),
  })
  .superRefine(checkPayment);

// Corrects a wrong entry (a typo in the amount, the dates, the reference). The currency, the proof and
// the status are not changed here: void it and record it again for those.
export const editPaymentSchema = paymentFields
  .extend({ action: z.literal("edit") })
  .superRefine(checkPayment);
export type EditPaymentInput = z.infer<typeof editPaymentSchema>;
export type EditPaymentBody = z.input<typeof editPaymentSchema>;

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
export type RecordPaymentBody = z.input<typeof recordPaymentSchema>;

// Verify a pending payment, or void one (a reason is required).
export const changePaymentSchema = z
  .object({
    action: z.enum(["verify", "void"], "Unknown action."),
    reason: optionalText(300),
  })
  .superRefine((v, ctx) => {
    if (v.action === "void" && (v.reason?.length ?? 0) < 3)
      ctx.addIssue({
        code: "custom",
        path: ["reason"],
        message: "Say why it is voided (at least 3 characters).",
      });
  });

export type ChangePaymentInput = z.infer<typeof changePaymentSchema>;
export type ChangePaymentBody = z.input<typeof changePaymentSchema>;

export const paymentListSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

// Query string of GET /api/platform/payments. "due": only institutions whose access ends soon.
export const platformPaymentListSchema = z.object({
  status: blankAsUndefined(z.enum(["pending", "verified", "void"])),
  due: blankAsUndefined(z.enum(["true", "false"])).transform(
    (v) => v === "true",
  ),
  search: optionalText(100),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
export type PlatformPaymentListInput = z.infer<
  typeof platformPaymentListSchema
>;
export const parsePlatformPaymentList = (query: unknown) =>
  run(platformPaymentListSchema, query);

export const parseRecordPayment = (body: unknown) =>
  run(recordPaymentSchema, body);
export const parseEditPayment = (body: unknown) => run(editPaymentSchema, body);
export const parseChangePayment = (body: unknown) =>
  run(changePaymentSchema, body);
export const parsePaymentList = (query: unknown) =>
  run(paymentListSchema, query);
export const isPaymentId = (value: string) => z.uuid().safeParse(value).success;
