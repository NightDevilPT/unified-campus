import type { Result } from "@/lib/platform-auth/types";
import { auditService } from "@/lib/services/audit/audit.service";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { storage } from "@/lib/services/storage/storage.service";
import { dateAfterDays, isoDay } from "@/utils/date";
import { likePattern } from "@/utils/text";
import {
  DUE_SOON_DAYS,
  type PaymentDetail,
  type PaymentResult,
  type PaymentsSummary,
  type PaymentState,
  type PaymentView,
  type PlatformPaymentRow,
} from "./types";
import type {
  ChangePaymentInput,
  PlatformPaymentListInput,
  EditPaymentInput,
  RecordPaymentInput,
} from "./validation";

const log = logger.child("payments");

type Actor = { id: string };
type Req = { headers: Headers };
type Tx = Parameters<Parameters<PlatformDb["transaction"]>[0]>[0];
export type ProofUpload = { fileName: string; bytes: Uint8Array };

const when = (value: Date | string | null | undefined) =>
  value ? new Date(value).toISOString() : null;

// ---- The rule that links payments to access ---------------------------------------------------------
// The institution's access ends on the latest `period_to` among its VERIFIED payments. A pending
// payment changes nothing; verifying one extends access; voiding one can shorten it. Call it inside the
// transaction of every change to a payment, after the payment row was written.
//
// When no verified payment is left (the only one was voided) the end date goes back to the one agreed
// before payments moved it (`subscriptions.base_valid_until`, saved by the first verified payment).
// A paid institution is no longer on trial, and an expired one with access again becomes active again.
// A suspended or cancelled subscription keeps its state: a payment never lifts a suspension.
export const applyPayment = async (
  tx: Tx,
  tenantId: string,
): Promise<{ validUntil: string; changed: boolean }> => {
  const { PaymentEntry, Subscription, Tenant } = tx.orm.public;
  const sub = await Subscription.where({ tenantId }).first();
  if (!sub)
    throw new Error("applyPayment: the institution has no subscription");
  const current = isoDay(sub.validUntil);
  const verified = await PaymentEntry.where({
    tenantId,
    status: "verified",
  }).all();
  if (!verified.length) {
    // Nothing is paid any more (the last verified payment was voided): access returns to the end date
    // that was agreed before payments moved it, when there is one.
    const base = sub.baseValidUntil ? isoDay(sub.baseValidUntil) : null;
    if (!base) return { validUntil: current, changed: false };
    await Subscription.where({ tenantId }).updateAll({
      validUntil: base,
      baseValidUntil: null,
    });
    const tenant = await Tenant.where({ id: tenantId }).first();
    if (tenant && base !== current)
      await Tenant.where({ id: tenantId }).updateAll({
        modulesVersion: tenant.modulesVersion + 1,
      });
    return { validUntil: base, changed: base !== current };
  }

  const until = verified
    .map((p) => isoDay(p.periodTo))
    .sort()
    .at(-1)!;
  const from = verified.map((p) => isoDay(p.periodFrom)).sort()[0];
  const validFrom = from < isoDay(sub.validFrom) ? from : isoDay(sub.validFrom);
  const status =
    sub.status === "expired" || sub.status === "trial" ? "active" : sub.status;
  const same =
    until === current &&
    validFrom === isoDay(sub.validFrom) &&
    status === sub.status &&
    !sub.isTrial;
  if (same) return { validUntil: current, changed: false };

  await Subscription.where({ tenantId }).updateAll({
    validFrom,
    validUntil: until,
    // The first payment remembers the agreed end date, so a void can bring it back.
    baseValidUntil: sub.baseValidUntil ?? sub.validUntil,
    status,
    isTrial: false,
    trialEndsAt: null,
    ...(status !== sub.status && { statusChangedAt: new Date() }),
  });
  // Cached access checks refresh when the dates move.
  const tenant = await Tenant.where({ id: tenantId }).first();
  if (tenant && until !== current)
    await Tenant.where({ id: tenantId }).updateAll({
      modulesVersion: tenant.modulesVersion + 1,
    });
  return { validUntil: until, changed: true };
};

// Whether the institution has a verified payment (used by activation when payment is required).
export const hasVerifiedPayment = async (
  tenantId: string,
  db: PlatformDb = dbService.platform(),
): Promise<boolean> =>
  !!(await db.orm.public.PaymentEntry.where({
    tenantId,
    status: "verified",
  }).first());

// "paid" (a verified payment exists), "pending" (only waiting ones) or "unpaid".
export const paymentState = async (
  tenantId: string,
  db: PlatformDb = dbService.platform(),
): Promise<{ state: PaymentState; pendingCount: number }> => {
  const rows = await db.orm.public.PaymentEntry.where({ tenantId }).all();
  const pendingCount = rows.filter((p) => p.status === "pending").length;
  const paid = rows.some((p) => p.status === "verified");
  return {
    state: paid ? "paid" : pendingCount ? "pending" : "unpaid",
    pendingCount,
  };
};

const viewOf = (
  p: Awaited<
    ReturnType<PlatformDb["orm"]["public"]["PaymentEntry"]["all"]>
  >[number],
  proofs: Map<string, { fileName: string; url: string }>,
): PaymentView => ({
  id: p.id,
  amount: String(p.amount),
  currency: p.currency,
  method: p.method,
  referenceNo: p.referenceNo,
  paidOn: isoDay(p.paidOn),
  periodFrom: isoDay(p.periodFrom),
  periodTo: isoDay(p.periodTo),
  status: p.status,
  notes: p.notes,
  proof: (p.proofFileId && proofs.get(p.proofFileId)) || null,
  recordedAt: when(p.recordedAt),
  verifiedAt: when(p.verifiedAt),
  voidedAt: when(p.voidedAt),
  voidReason: p.voidReason,
  onVoid: null,
});

// Proof links for a set of payments, in one query.
const proofsOf = async (
  rows: { proofFileId: string | null }[],
  db: PlatformDb,
) => {
  const ids = rows.flatMap((r) => (r.proofFileId ? [r.proofFileId] : []));
  const links = await storage.links(ids, db);
  const files = ids.length
    ? await db.orm.public.StoredFile.where((r) => r.id.in(ids)).all()
    : [];
  return new Map(
    files.flatMap((f) => {
      const url = links.get(f.id);
      return url ? [[f.id, { fileName: f.fileName, url }] as const] : [];
    }),
  );
};

// One page of an institution's payments, newest first.
export const listPayments = async (
  tenantId: string,
  { page, pageSize }: { page: number; pageSize: number },
  db: PlatformDb = dbService.platform(),
) => {
  const { Tenant, PaymentEntry } = db.orm.public;
  if (!(await Tenant.where({ id: tenantId }).first())) return null;
  const mine = PaymentEntry.where({ tenantId });
  const [{ total }, rows] = await Promise.all([
    mine.aggregate((a) => ({ total: a.count() })),
    mine
      .orderBy([(r) => r.paidOn.desc(), (r) => r.createdAt.desc()])
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all(),
  ]);
  const proofs = await proofsOf(rows, db);

  // Where access would go if each verified payment were voided (see applyPayment): the latest end date
  // of the others, else the agreed date saved before the first payment, else it would not move.
  const [sub, verified] = await Promise.all([
    db.orm.public.Subscription.where({ tenantId }).first(),
    PaymentEntry.where({ tenantId, status: "verified" }).all(),
  ]);
  const onVoid = (id: string) => {
    const others = verified.filter((p) => p.id !== id);
    if (others.length)
      return {
        validUntil: others
          .map((p) => isoDay(p.periodTo))
          .sort()
          .at(-1)!,
        noSavedDate: false,
      };
    if (sub?.baseValidUntil)
      return { validUntil: isoDay(sub.baseValidUntil), noSavedDate: false };
    return {
      validUntil: sub ? isoDay(sub.validUntil) : "",
      noSavedDate: true,
    };
  };
  return {
    items: rows.map((r) => ({
      ...viewOf(r, proofs),
      onVoid: r.status === "verified" ? onVoid(r.id) : null,
    })),
    page,
    pageSize,
    total: total ?? 0,
  };
};

const NO_SUBSCRIPTION =
  "Set the validity dates first (step 2 of the setup), then record the payment.";

// Records a payment. With `verify` it is verified at once and the access dates move in the same
// transaction. The proof file (optional) is saved with it. Never saved twice: the route wraps it in
// the idempotency service, and a reference number can be used once among non-voided payments.
export const recordPayment = async (
  tenantId: string,
  input: RecordPaymentInput,
  proof: ProofUpload | null,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<PaymentResult>> => {
  const { Tenant, Subscription, PaymentEntry } = db.orm.public;
  const tenant = await Tenant.where({ id: tenantId }).first();
  if (!tenant) return { ok: false, error: { code: "NOT_FOUND" } };
  if (tenant.status === "archived")
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "An archived institution cannot take payments.",
      },
    };
  const sub = await Subscription.where({ tenantId }).first();
  if (!sub)
    return { ok: false, error: { code: "CONFLICT", message: NO_SUBSCRIPTION } };

  if (input.referenceNo) {
    const same = await PaymentEntry.where({
      tenantId,
      referenceNo: input.referenceNo,
    }).all();
    if (same.some((p) => p.status !== "void"))
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          details: [
            {
              field: "referenceNo",
              message: "This reference number is already used by a payment.",
            },
          ],
        },
      };
  }

  let file = null;
  if (proof) {
    const prepared = await storage.prepare("payment_proof", tenant.slug, proof);
    if (!prepared.ok)
      return {
        ok: false,
        error: {
          code: prepared.error.code,
          details: prepared.error.details?.map((d) => ({
            ...d,
            field: "proof",
          })),
        },
      };
    file = prepared.data;
  }

  try {
    const result = await db.transaction(async (tx) => {
      const now = new Date();
      const proofRow = file
        ? await storage.record(tx, file, {
            tenantId,
            uploadedById: actor.id,
          })
        : null;
      const row = await tx.orm.public.PaymentEntry.create({
        tenantId,
        subscriptionId: sub.id,
        amount: input.amount,
        currency: input.currency,
        method: input.method,
        referenceNo: input.referenceNo ?? null,
        paidOn: input.paidOn,
        periodFrom: input.periodFrom,
        periodTo: input.periodTo,
        source: "manual",
        status: input.verify ? "verified" : "pending",
        proofFileId: proofRow?.id ?? null,
        notes: input.notes ?? null,
        recordedById: actor.id,
        recordedAt: now,
        ...(input.verify && { verifiedById: actor.id, verifiedAt: now }),
      });
      const applied = input.verify
        ? await applyPayment(tx, tenantId)
        : { validUntil: isoDay(sub.validUntil) };
      await auditService.record(
        {
          action: "payment.recorded",
          actorId: actor.id,
          tenantId,
          entity: "payment",
          entityId: row.id,
          after: {
            amount: input.amount,
            currency: input.currency,
            method: input.method,
            referenceNo: input.referenceNo ?? null,
            periodFrom: input.periodFrom,
            periodTo: input.periodTo,
            status: row.status,
            proof: file?.fileName ?? null,
          },
          request,
        },
        tx,
      );
      return { row, validUntil: applied.validUntil };
    });
    log.info("payment recorded", {
      tenantId,
      paymentId: result.row.id,
      status: result.row.status,
    });
    const proofs = await proofsOf([result.row], db);
    return {
      ok: true,
      data: {
        payment: viewOf(result.row, proofs),
        validUntil: result.validUntil,
      },
    };
  } catch (err) {
    if (file) await storage.discard(file); // never leave a file no payment points at
    throw err;
  }
};

// Verify a pending payment, or void one with a reason. Both recompute the access dates. Repeating a
// void is harmless.
export const changePayment = async (
  tenantId: string,
  paymentId: string,
  input: ChangePaymentInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<PaymentResult>> => {
  const entry = await db.orm.public.PaymentEntry.where({
    id: paymentId,
    tenantId,
  }).first();
  if (!entry) return { ok: false, error: { code: "NOT_FOUND" } };

  const verifying = input.action === "verify";
  if (verifying && entry.status !== "pending")
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message:
          entry.status === "verified"
            ? "This payment is already verified."
            : "A voided payment cannot be verified. Record it again.",
      },
    };
  const sub = await db.orm.public.Subscription.where({ tenantId }).first();
  if (!verifying && entry.status === "void")
    return {
      ok: true,
      data: {
        payment: viewOf(entry, await proofsOf([entry], db)),
        validUntil: sub ? isoDay(sub.validUntil) : isoDay(entry.periodTo),
      },
    };

  const now = new Date();
  const row = await db.transaction(async (tx) => {
    const { PaymentEntry, Subscription } = tx.orm.public;
    const before = await Subscription.where({ tenantId }).first();
    await PaymentEntry.where({ id: paymentId }).updateAll(
      verifying
        ? { status: "verified", verifiedById: actor.id, verifiedAt: now }
        : {
            status: "void",
            voidedById: actor.id,
            voidedAt: now,
            voidReason: input.reason ?? null,
          },
    );
    const applied = await applyPayment(tx, tenantId);
    await auditService.record(
      {
        action: verifying ? "payment.verified" : "payment.voided",
        actorId: actor.id,
        tenantId,
        entity: "payment",
        entityId: paymentId,
        before: {
          status: entry.status,
          validUntil: before ? isoDay(before.validUntil) : null,
        },
        after: {
          status: verifying ? "verified" : "void",
          validUntil: applied.validUntil,
          ...(!verifying && { reason: input.reason }),
        },
        request,
      },
      tx,
    );
    return {
      applied,
      updated: await PaymentEntry.where({ id: paymentId }).first(),
    };
  });
  log.info(verifying ? "payment verified" : "payment voided", {
    tenantId,
    paymentId,
  });
  return {
    ok: true,
    data: {
      payment: viewOf(row.updated!, await proofsOf([row.updated!], db)),
      validUntil: row.applied.validUntil,
    },
  };
};

// Corrects a pending or verified payment (a wrong amount, date or reference). A verified one changes
// the access dates again, in the same transaction. A voided payment is closed: record a new one.
export const updatePayment = async (
  tenantId: string,
  paymentId: string,
  input: EditPaymentInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<PaymentResult>> => {
  const { PaymentEntry } = db.orm.public;
  const entry = await PaymentEntry.where({ id: paymentId, tenantId }).first();
  if (!entry) return { ok: false, error: { code: "NOT_FOUND" } };
  if (entry.status === "void")
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "A voided payment cannot be edited. Record it again.",
      },
    };
  if (input.referenceNo) {
    const same = await PaymentEntry.where({
      tenantId,
      referenceNo: input.referenceNo,
    }).all();
    if (same.some((p) => p.id !== paymentId && p.status !== "void"))
      return {
        ok: false,
        error: {
          code: "VALIDATION_ERROR",
          details: [
            {
              field: "referenceNo",
              message: "This reference number is already used by a payment.",
            },
          ],
        },
      };
  }

  const snapshot = (p: {
    amount: unknown;
    method: string;
    referenceNo: string | null;
    paidOn: Date | string;
    periodFrom: Date | string;
    periodTo: Date | string;
    notes: string | null;
  }) => ({
    amount: String(p.amount),
    method: p.method,
    referenceNo: p.referenceNo,
    paidOn: isoDay(p.paidOn),
    periodFrom: isoDay(p.periodFrom),
    periodTo: isoDay(p.periodTo),
    notes: p.notes,
  });
  const next = {
    amount: input.amount,
    method: input.method,
    referenceNo: input.referenceNo ?? null,
    paidOn: input.paidOn,
    periodFrom: input.periodFrom,
    periodTo: input.periodTo,
    notes: input.notes ?? null,
  };

  const out = await db.transaction(async (tx) => {
    const before = await tx.orm.public.Subscription.where({
      tenantId,
    }).first();
    await tx.orm.public.PaymentEntry.where({ id: paymentId }).updateAll(next);
    const applied =
      entry.status === "verified"
        ? await applyPayment(tx, tenantId)
        : { validUntil: before ? isoDay(before.validUntil) : next.periodTo };
    await auditService.record(
      {
        action: "payment.updated",
        actorId: actor.id,
        tenantId,
        entity: "payment",
        entityId: paymentId,
        before: {
          ...snapshot(entry),
          validUntil: before ? isoDay(before.validUntil) : null,
        },
        after: { ...next, validUntil: applied.validUntil },
        request,
      },
      tx,
    );
    return {
      updated: await tx.orm.public.PaymentEntry.where({
        id: paymentId,
      }).first(),
      validUntil: applied.validUntil,
    };
  });
  log.info("payment edited", { tenantId, paymentId });
  return {
    ok: true,
    data: {
      payment: viewOf(out.updated!, await proofsOf([out.updated!], db)),
      validUntil: out.validUntil,
    },
  };
};

// One page of payments of every institution, newest first (the Subscriptions and payments screen).
// `due` keeps the payments of institutions whose access ends within DUE_SOON_DAYS days.
export const listAllPayments = async (
  { status, due, search, page, pageSize }: PlatformPaymentListInput,
  db: PlatformDb = dbService.platform(),
) => {
  const { Tenant, Subscription, PaymentEntry } = db.orm.public;

  // Institutions the list is limited to, when a search or "due soon" is on.
  let tenantIds: string[] | null = null;
  if (search) {
    const found = await Tenant.where((r) =>
      r.name.ilike(likePattern(search)),
    ).all();
    tenantIds = found.map((t) => t.id);
  }
  if (due) {
    const today = isoDay(new Date());
    const soon = dateAfterDays(DUE_SOON_DAYS);
    const subs = await Subscription.where({ status: "active" })
      .where((r) => r.validUntil.gte(today))
      .where((r) => r.validUntil.lte(soon))
      .all();
    const ids = new Set(subs.map((s) => s.tenantId));
    tenantIds = tenantIds ? tenantIds.filter((id) => ids.has(id)) : [...ids];
  }
  if (tenantIds && !tenantIds.length)
    return { items: [] as PlatformPaymentRow[], page, pageSize, total: 0 };

  let payments = PaymentEntry.where((r) => r.id.isNotNull());
  if (status) payments = payments.where({ status });
  if (tenantIds) {
    const ids = tenantIds;
    payments = payments.where((r) => r.tenantId.in(ids));
  }
  const [{ total }, rows] = await Promise.all([
    payments.aggregate((a) => ({ total: a.count() })),
    payments
      .orderBy([(r) => r.paidOn.desc(), (r) => r.createdAt.desc()])
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all(),
  ]);
  const ids = [...new Set(rows.map((r) => r.tenantId))];
  const tenants = ids.length
    ? await Tenant.where((r) => r.id.in(ids)).all()
    : [];
  const name = new Map(tenants.map((t) => [t.id, t.name]));
  const proofs = await proofsOf(rows, db);
  return {
    items: rows.map((r): PlatformPaymentRow => ({
      ...viewOf(r, proofs),
      tenantId: r.tenantId,
      tenantName: name.get(r.tenantId) ?? "Unknown",
    })),
    page,
    pageSize,
    total: total ?? 0,
  };
};

// The four cards above the platform-wide list.
export const getPaymentsSummary = async (
  db: PlatformDb = dbService.platform(),
): Promise<PaymentsSummary> => {
  const { PaymentEntry, Subscription } = db.orm.public;
  const now = new Date();
  const today = isoDay(now);
  const soon = dateAfterDays(DUE_SOON_DAYS);
  const monthStart = `${today.slice(0, 7)}-01`;

  const [month, pending, due, expired, suspended] = await Promise.all([
    PaymentEntry.where({ status: "verified" })
      .where((r) => r.paidOn.gte(monthStart))
      .all(),
    PaymentEntry.where({ status: "pending" }).aggregate((a) => ({
      n: a.count(),
    })),
    Subscription.where({ status: "active" })
      .where((r) => r.validUntil.gte(today))
      .where((r) => r.validUntil.lte(soon))
      .aggregate((a) => ({ n: a.count() })),
    Subscription.where({ status: "expired" }).aggregate((a) => ({
      n: a.count(),
    })),
    Subscription.where({ status: "suspended" }).aggregate((a) => ({
      n: a.count(),
    })),
  ]);
  // Money is added in cents so no digit is lost; every payment is in INR for now.
  const cents = month.reduce(
    (sum, p) => sum + Math.round(Number(p.amount) * 100),
    0,
  );
  return {
    collectedThisMonth: { amount: (cents / 100).toFixed(2), currency: "INR" },
    dueSoon: due.n ?? 0,
    pendingVerification: pending.n ?? 0,
    blocked: (expired.n ?? 0) + (suspended.n ?? 0),
  };
};

// One payment with its institution, for the payment page. A voided payment can be opened too.
export const getPaymentDetail = async (
  paymentId: string,
  db: PlatformDb = dbService.platform(),
): Promise<Result<PaymentDetail>> => {
  const { Tenant, PlatformUser, PaymentEntry } = db.orm.public;
  const row = await PaymentEntry.where({ id: paymentId }).first();
  if (!row) return { ok: false, error: { code: "NOT_FOUND" } };
  const tenant = await Tenant.where({ id: row.tenantId }).first();
  if (!tenant) return { ok: false, error: { code: "NOT_FOUND" } };
  const people = [row.recordedById, row.verifiedById].filter(
    (id): id is string => !!id,
  );
  const users = people.length
    ? await PlatformUser.where((r) => r.id.in(people)).all()
    : [];
  const nameOf = (id: string | null) =>
    users.find((u) => u.id === id)?.fullName ?? null;
  return {
    ok: true,
    data: {
      ...viewOf(row, await proofsOf([row], db)),
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        institutionType: tenant.institutionType,
        status: tenant.status,
      },
      recordedBy: nameOf(row.recordedById),
      verifiedBy: nameOf(row.verifiedById),
    },
  };
};
