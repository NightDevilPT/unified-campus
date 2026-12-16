import { config } from "@/config";
import type { Result } from "@/lib/platform-auth/types";
import { hasVerifiedPayment, paymentState } from "@/lib/payments";
import type { PaymentState } from "@/lib/payments/types";
import { auditService } from "@/lib/services/audit/audit.service";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { storage } from "@/lib/services/storage/storage.service";
import { dateAfterDays, isoDay } from "@/utils/date";
import { encryptSecret } from "@/utils/secret";
import { likePattern } from "@/utils/text";
import {
  EXPIRING_DAYS,
  type ConnectionResult,
  type TenantDraft,
  type TenantListItem,
  type TenantModulesSetup,
  type TenantOverview,
  type TenantSummary,
} from "./types";
import type {
  ActivateTenantInput,
  CreateTenantInput,
  SaveModulesInput,
  TenantListInput,
  TenantStatusInput,
  UpdateTenantInput,
} from "./validation";

const log = logger.child("tenants");

// One page of institutions with their subscription, number of modules and database health.
// The relations are read in three extra queries for the ids of this page only (no N+1).
export const listTenants = async (
  query: TenantListInput,
  db: PlatformDb = dbService.platform(),
) => {
  const { search, status, page, pageSize } = query;

  let tenants = db.orm.public.Tenant.where((r) => r.id.isNotNull());
  if (status) tenants = tenants.where({ status });
  if (search) tenants = tenants.where((r) => r.name.ilike(likePattern(search)));

  const [{ total }, rows] = await Promise.all([
    tenants.aggregate((a) => ({ total: a.count() })),
    tenants
      .orderBy([(r) => r.createdAt.desc(), (r) => r.id.desc()])
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all(),
  ]);

  const ids = rows.map((r) => r.id);
  const [subscriptions, modules, databases, payments] = ids.length
    ? await Promise.all([
        db.orm.public.Subscription.where((r) => r.tenantId.in(ids)).all(),
        db.orm.public.TenantModule.where((r) => r.tenantId.in(ids))
          .where({ enabled: true })
          .all(),
        db.orm.public.TenantDatabase.where((r) => r.tenantId.in(ids)).all(),
        db.orm.public.PaymentEntry.where((r) => r.tenantId.in(ids))
          .where((r) => r.status.in(["verified", "pending"]))
          .all(),
      ])
    : [[], [], [], []];

  const logos = await storage.links(
    rows.flatMap((r) => (r.logoFileId ? [r.logoFileId] : [])),
    db,
  );
  const subscriptionOf = new Map(subscriptions.map((s) => [s.tenantId, s]));
  const databaseOf = new Map(databases.map((d) => [d.tenantId, d]));
  // paid: a verified payment; pending: only waiting ones; unpaid: none (a void one does not count)
  const paymentOf = new Map<string, PaymentState>();
  for (const p of payments)
    if (p.status === "verified" || !paymentOf.has(p.tenantId))
      paymentOf.set(p.tenantId, p.status === "verified" ? "paid" : "pending");
  const modulesOf = new Map<string, number>();
  for (const m of modules)
    modulesOf.set(m.tenantId, (modulesOf.get(m.tenantId) ?? 0) + 1);

  const items = rows.map((row): TenantListItem => {
    const sub = subscriptionOf.get(row.id);
    return {
      id: row.id,
      name: row.name,
      slug: row.slug,
      institutionType: row.institutionType,
      status: row.status,
      subscription: sub
        ? {
            status: sub.status,
            isTrial: sub.isTrial,
            validUntil: isoDay(sub.validUntil),
          }
        : null,
      modulesEnabled: modulesOf.get(row.id) ?? 0,
      payment: paymentOf.get(row.id) ?? "unpaid",
      databaseHealth: databaseOf.get(row.id)?.health ?? null,
      logoUrl: (row.logoFileId && logos.get(row.logoFileId)) || null,
    };
  });
  return { items, page, pageSize, total: total ?? 0 };
};

// The four numbers above the list.
export const getTenantSummary = async (
  db: PlatformDb = dbService.platform(),
): Promise<TenantSummary> => {
  const today = isoDay(new Date());
  const soon = dateAfterDays(EXPIRING_DAYS);
  const { Tenant, Subscription } = db.orm.public;

  const [active, onTrial, expiringSoon, expired, suspended] = await Promise.all(
    [
      Tenant.where({ status: "active" }).aggregate((a) => ({ n: a.count() })),
      Subscription.where({ status: "trial" }).aggregate((a) => ({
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
    ],
  );
  return {
    active: active.n ?? 0,
    onTrial: onTrial.n ?? 0,
    expiringSoon: expiringSoon.n ?? 0,
    paused: (expired.n ?? 0) + (suspended.n ?? 0),
  };
};

// ---- Setup wizard, step 1 -------------------------------------------------------------------------

type Actor = { id: string };
type Req = { headers: Headers }; // only the headers are read (client address and browser, for the audit log)
export type LogoUpload = { fileName: string; bytes: Uint8Array };

const SLUG_TAKEN = [{ field: "slug", message: "This slug is already taken." }];
const MAX_STEP_AFTER_DETAILS = 2; // after step 1 is saved the user opens step 2 next

// The institution form arrives as JSON, or as multipart when it carries a logo. Gives the text fields
// (still unchecked) and the logo file, if any. Works on any web `Request`, so the routes stay thin.
export const readTenantInput = async (
  request: Request,
  fileField = "logo", // the name of the file part (a payment sends its proof as "proof")
): Promise<{ fields: unknown; logo: LogoUpload | null }> => {
  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .startsWith("multipart/form-data")
  ) {
    return { fields: await request.json().catch(() => null), logo: null };
  }
  const form = await request.formData().catch(() => null);
  if (!form) return { fields: null, logo: null };
  const fields: Record<string, string> = {};
  for (const [name, value] of form.entries())
    if (typeof value === "string") fields[name] = value;
  const file = form.get(fileField);
  const logo =
    file instanceof File && file.size > 0
      ? { fileName: file.name, bytes: new Uint8Array(await file.arrayBuffer()) }
      : null;
  return { fields, logo };
};

// The draft as the wizard sees it. The stored URL is never read here: only its host. The logo is a
// signed link that works for a few minutes.
const draftOf = (
  tenant: {
    id: string;
    name: string;
    slug: string;
    institutionType: TenantDraft["institutionType"];
    contactEmail: string | null;
    contactPhone: string | null;
    city: string | null;
    status: TenantDraft["status"];
    wizardStep: number;
  },
  database?: {
    host: string | null;
    health: "unknown" | "connected" | "unreachable";
    lastError: string | null;
  } | null,
  logo?: { url: string; fileName: string } | null,
): TenantDraft => ({
  id: tenant.id,
  name: tenant.name,
  slug: tenant.slug,
  institutionType: tenant.institutionType,
  contactEmail: tenant.contactEmail,
  contactPhone: tenant.contactPhone,
  city: tenant.city,
  status: tenant.status,
  wizardStep: tenant.wizardStep,
  paymentRequired: config.payment.requiredToActivate,
  database: database
    ? {
        host: database.host,
        health: database.health,
        lastError: database.lastError,
      }
    : null,
  logo: logo ?? null,
});

// Is this slug free? `exceptId` lets a draft keep its own slug.
export const slugAvailable = async (
  slug: string,
  exceptId?: string,
  db: PlatformDb = dbService.platform(),
) => {
  const row = await db.orm.public.Tenant.where({ slug }).first();
  return !row || row.id === exceptId;
};

// "Test connection" for a URL typed in the form. Nothing is stored.
export const testDatabaseUrl = async (
  databaseUrl: string,
): Promise<ConnectionResult> => {
  const result = await dbService.testConnection(databaseUrl);
  return result.ok
    ? {
        connected: true,
        message: "Connection works. Tables will be created when you activate.",
      }
    : { connected: false, message: result.error };
};

// Encrypts the URL and tests it on the server (the browser's "Test connection" result is never trusted).
const sealUrl = async (databaseUrl: string) => {
  const keyId = config.secrets.keyId;
  const key = config.secrets.keys[keyId];
  if (!key) throw new Error("The current encryption key is not available");
  const test = await dbService.testConnection(databaseUrl);
  return {
    encrypted: encryptSecret(databaseUrl, key),
    keyId,
    host: dbService.hostOf(databaseUrl),
    health: test.ok ? ("connected" as const) : ("unreachable" as const),
    lastError: test.ok ? null : test.error,
  };
};

// Step 1 "Next" on a new institution: saves the draft, its database and its logo in one transaction, with
// the audit row. The logo goes to the storage first (the slug is known) and is removed again if the save fails.
export const createTenantDraft = async (
  input: CreateTenantInput,
  logo: LogoUpload | null,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<TenantDraft>> => {
  if (!(await slugAvailable(input.slug, undefined, db)))
    return { ok: false, error: { code: "CONFLICT", details: SLUG_TAKEN } };
  const sealed = await sealUrl(input.databaseUrl);

  let file = null;
  if (logo) {
    const prepared = await storage.prepare("logo", input.slug, logo);
    if (!prepared.ok)
      return {
        ok: false,
        error: {
          code: prepared.error.code,
          details: prepared.error.details?.map((d) => ({
            ...d,
            field: "logo",
          })),
        },
      };
    file = prepared.data;
  }

  try {
    const draft = await db.transaction(async (tx) => {
      const tenant = await tx.orm.public.Tenant.create({
        name: input.name,
        slug: input.slug,
        institutionType: input.institutionType,
        contactEmail: input.contactEmail,
        contactPhone: input.contactPhone ?? null,
        city: input.city ?? null,
        status: "draft",
        wizardStep: MAX_STEP_AFTER_DETAILS,
        createdById: actor.id,
      });
      const database = await tx.orm.public.TenantDatabase.create({
        tenantId: tenant.id,
        connectionMode: "url",
        dbUrlEncrypted: sealed.encrypted,
        encryptionKeyId: sealed.keyId,
        host: sealed.host,
        health: sealed.health,
        lastCheckedAt: new Date(),
        lastError: sealed.lastError,
      });
      if (file) {
        const row = await storage.record(tx, file, {
          tenantId: tenant.id,
          uploadedById: actor.id,
        });
        await tx.orm.public.Tenant.where({ id: tenant.id }).updateAll({
          logoFileId: row.id,
        });
      }
      await auditService.record(
        {
          action: "tenant.created",
          actorId: actor.id,
          tenantId: tenant.id,
          entity: "tenant",
          entityId: tenant.id,
          after: {
            name: tenant.name,
            slug: tenant.slug,
            institutionType: tenant.institutionType,
            status: tenant.status,
            databaseHost: database.host,
            databaseHealth: database.health,
            logo: file?.fileName ?? null,
          },
          request,
        },
        tx,
      );
      return tenant.id;
    });
    log.success("institution draft created", {
      tenantId: draft,
      slug: input.slug,
    });
    return { ok: true, data: (await getTenantDraft(draft, db))! };
  } catch (err) {
    if (file) await storage.discard(file);
    // Two people took the same slug at the same moment: the unique index decides.
    if (!(await slugAvailable(input.slug, undefined, db)))
      return { ok: false, error: { code: "CONFLICT", details: SLUG_TAKEN } };
    throw err;
  }
};

// One draft for the wizard (also used to resume it). Null when there is no such institution.
export const getTenantDraft = async (
  id: string,
  db: PlatformDb = dbService.platform(),
): Promise<TenantDraft | null> => {
  const tenant = await db.orm.public.Tenant.where({ id }).first();
  if (!tenant) return null;
  const database = await db.orm.public.TenantDatabase.where({
    tenantId: id,
  }).first();
  const link = tenant.logoFileId
    ? await storage.link(tenant.logoFileId, db)
    : null;
  return draftOf(
    tenant,
    database,
    link && { url: link.url, fileName: link.fileName },
  );
};

// A draft is edited in the setup; a live institution (active, suspended...) is edited the same way.
// Only an archived one, or one being set up right now, is closed.
const NOT_EDITABLE = "This institution cannot be edited now.";
const editable = (status: string) =>
  status !== "archived" && status !== "provisioning";

// Step 1 "Next" on a draft that already exists: saves what changed. A new database URL replaces the old
// one, a new logo replaces the old one (which is then removed from the storage).
export const updateTenantDraft = async (
  id: string,
  input: UpdateTenantInput,
  logo: LogoUpload | null,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<TenantDraft>> => {
  const before = await getTenantDraft(id, db);
  if (!before) return { ok: false, error: { code: "NOT_FOUND" } };
  if (!editable(before.status))
    return { ok: false, error: { code: "CONFLICT", message: NOT_EDITABLE } };

  const { databaseUrl, ...details } = input;
  const sealed = databaseUrl ? await sealUrl(databaseUrl) : null;

  // The same picture as the saved logo is not uploaded again.
  const current = (await db.orm.public.Tenant.where({ id }).first())
    ?.logoFileId;
  if (logo && current && (await storage.sameBytes(current, logo.bytes, db)))
    logo = null;

  let file = null;
  if (logo) {
    const prepared = await storage.prepare("logo", before.slug, logo);
    if (!prepared.ok)
      return {
        ok: false,
        error: {
          code: prepared.error.code,
          details: prepared.error.details?.map((d) => ({
            ...d,
            field: "logo",
          })),
        },
      };
    file = prepared.data;
  }
  const oldLogoId = file ? (current ?? null) : null;

  try {
    await db.transaction(async (tx) => {
      const { Tenant, TenantDatabase } = tx.orm.public;
      const logoRow = file
        ? await storage.record(tx, file, {
            tenantId: id,
            uploadedById: actor.id,
          })
        : null;
      await Tenant.where({ id }).updateAll({
        ...(details.name !== undefined && { name: details.name }),
        ...(details.institutionType !== undefined && {
          institutionType: details.institutionType,
        }),
        ...(details.contactEmail !== undefined && {
          contactEmail: details.contactEmail,
        }),
        ...(details.contactPhone !== undefined && {
          contactPhone: details.contactPhone,
        }),
        ...(details.city !== undefined && { city: details.city }),
        ...(logoRow && { logoFileId: logoRow.id }),
        wizardStep: Math.max(before.wizardStep, MAX_STEP_AFTER_DETAILS),
      });
      if (sealed) {
        await TenantDatabase.where({ tenantId: id }).updateAll({
          dbUrlEncrypted: sealed.encrypted,
          encryptionKeyId: sealed.keyId,
          host: sealed.host,
          health: sealed.health,
          lastCheckedAt: new Date(),
          lastError: sealed.lastError,
          urlReplacedAt: new Date(),
          urlReplacedById: actor.id,
        });
      }
      const after = {
        ...before,
        ...details,
        database: sealed
          ? {
              host: sealed.host,
              health: sealed.health,
              lastError: sealed.lastError,
            }
          : before.database,
        logo: file ? { fileName: file.fileName } : before.logo,
      };
      const plain = (draft: {
        database: { host: string | null; health: string } | null;
        logo: { fileName: string } | null;
      }) => ({
        database: draft.database?.host ?? null,
        databaseHealth: draft.database?.health ?? null,
        logo: draft.logo?.fileName ?? null,
      });
      await auditService.record(
        {
          action: "tenant.updated",
          actorId: actor.id,
          tenantId: id,
          entity: "tenant",
          entityId: id,
          before: { ...before, ...plain(before) },
          after: { ...after, ...plain(after) },
          request,
        },
        tx,
      );
    });
  } catch (err) {
    if (file) await storage.discard(file);
    throw err;
  }
  if (oldLogoId) await storage.delete(oldLogoId, db); // the old logo is no longer used
  log.info("institution draft updated", {
    tenantId: id,
    urlReplaced: !!sealed,
    logoReplaced: !!file,
  });
  return { ok: true, data: (await getTenantDraft(id, db))! };
};

const MAX_STEP_AFTER_MODULES = 3; // after step 2 is saved the user opens step 3 next
const DEFAULT_VALIDITY_DAYS = 364; // one year, until the Super Admin picks the dates

// Step 2 of the wizard: the validity dates and every module with its switch and actions. Before step 2
// is saved once the values are the defaults: one year from today, core modules on, optional ones off.
export const getTenantModules = async (
  id: string,
  db: PlatformDb = dbService.platform(),
): Promise<TenantModulesSetup | null> => {
  if (!(await db.orm.public.Tenant.where({ id }).first())) return null;
  const { Module, ModuleAction, Subscription, TenantModule } = db.orm.public;
  const [modules, actions, sub, rows] = await Promise.all([
    Module.where({ isActive: true })
      .orderBy([(r) => r.sortOrder.asc()])
      .all(),
    ModuleAction.where({ isActive: true })
      .orderBy([(r) => r.sortOrder.asc()])
      .all(),
    Subscription.where({ tenantId: id }).first(),
    TenantModule.where({ tenantId: id }).all(),
  ]);
  const saved = new Map(rows.map((r) => [r.moduleCode, r]));
  return {
    validFrom: sub ? isoDay(sub.validFrom) : isoDay(new Date()),
    validUntil: sub
      ? isoDay(sub.validUntil)
      : dateAfterDays(DEFAULT_VALIDITY_DAYS),
    isTrial: sub?.isTrial ?? false,
    trialEndsAt: sub?.trialEndsAt ? isoDay(sub.trialEndsAt) : null,
    saved: !!sub,
    payment: {
      required: config.payment.requiredToActivate,
      state: (await paymentState(id, db)).state,
    },
    modules: modules.map((m) => {
      const row = saved.get(m.code);
      return {
        code: m.code,
        name: m.name,
        type: m.moduleType,
        enabled: sub ? !!row?.enabled : m.moduleType === "core",
        validUntilOverride: row?.validUntilOverride
          ? isoDay(row.validUntilOverride)
          : null,
        actions: actions
          .filter((a) => a.moduleCode === m.code)
          .map((a) => ({ code: a.actionCode, name: a.name })),
      };
    }),
  };
};

const shorterEndDates = (setup: TenantModulesSetup) =>
  setup.modules
    .filter((m) => m.enabled && m.validUntilOverride)
    .map((m) => `${m.name}: ${m.validUntilOverride}`)
    .join(", ");

// What the audit row stores for one state of step 2: plain values, so only what changed is listed.
const modulesSnapshot = (setup: TenantModulesSetup) => ({
  validFrom: setup.validFrom,
  validUntil: setup.validUntil,
  trial: setup.isTrial,
  ...(setup.trialEndsAt && { trialEndsAt: setup.trialEndsAt }),
  modulesOn: `${setup.modules.filter((m) => m.enabled).length} of ${setup.modules.length}`,
  ...(shorterEndDates(setup) && { shorterEndDates: shorterEndDates(setup) }),
});

// Everything that decides access: the dates and each module's switch and end date.
const accessState = (setup: TenantModulesSetup) =>
  JSON.stringify([
    setup.validFrom,
    setup.validUntil,
    setup.isTrial,
    setup.trialEndsAt,
    setup.modules.map((m) => [m.code, m.enabled, m.validUntilOverride]),
  ]);

// Step 2 "Next": saves the subscription dates and the switched-on modules in one transaction, moves the
// wizard to step 3 and, when anything changed, bumps modules_version (so cached access checks refresh).
export const saveTenantModules = async (
  id: string,
  input: SaveModulesInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<TenantModulesSetup>> => {
  const tenant = await db.orm.public.Tenant.where({ id }).first();
  if (!tenant) return { ok: false, error: { code: "NOT_FOUND" } };
  if (!editable(tenant.status))
    return { ok: false, error: { code: "CONFLICT", message: NOT_EDITABLE } };
  const before = (await getTenantModules(id, db))!;
  const known = new Map(before.modules.map((m) => [m.code, m]));
  const unknown = input.modules.findIndex((m) => !known.has(m.code));
  if (unknown >= 0)
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [
          {
            field: `modules.${unknown}`,
            message: "This module does not exist.",
          },
        ],
      },
    };

  // A live institution that has paid: its dates come from the payments, not from this form.
  if (
    tenant.status !== "draft" &&
    before.payment.state === "paid" &&
    (input.validFrom !== before.validFrom ||
      input.validUntil !== before.validUntil)
  )
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [
          {
            field: "validUntil",
            message:
              "The dates follow the payments. Record a payment to change them.",
          },
        ],
      },
    };

  const wanted = new Map(input.modules.map((m) => [m.code, m]));
  const now = new Date();
  await db.transaction(async (tx) => {
    const { Tenant, Subscription, TenantModule } = tx.orm.public;
    const sub = await Subscription.where({ tenantId: id }).first();
    // A draft gets its first status here; a live institution keeps the one it has (for example suspended).
    const status = input.isTrial
      ? ("trial" as const)
      : sub && tenant.status !== "draft" && sub.status !== "trial"
        ? sub.status
        : ("active" as const);
    // With verified payments the dates saved here become the new agreed end date a void returns to.
    const paid = !!(await tx.orm.public.PaymentEntry.where({
      tenantId: id,
      status: "verified",
    }).first());
    const period = {
      status,
      validFrom: input.validFrom,
      validUntil: input.validUntil,
      baseValidUntil: paid ? input.validUntil : null,
      isTrial: input.isTrial,
      trialEndsAt: input.isTrial ? (input.trialEndsAt ?? null) : null,
    };
    if (sub)
      await Subscription.where({ tenantId: id }).updateAll({
        ...period,
        ...(sub.status !== status && { statusChangedAt: now }),
      });
    else
      await Subscription.create({
        tenantId: id,
        ...period,
        statusChangedAt: now,
      });

    const rows = new Map(
      (await TenantModule.where({ tenantId: id }).all()).map((r) => [
        r.moduleCode,
        r,
      ]),
    );
    for (const code of known.keys()) {
      const want = wanted.get(code);
      const enabled = !!want?.enabled;
      const override = enabled ? (want?.validUntilOverride ?? null) : null;
      const row = rows.get(code);
      if (row) {
        const same =
          row.enabled === enabled &&
          (row.validUntilOverride ? isoDay(row.validUntilOverride) : null) ===
            override;
        if (!same)
          await TenantModule.where({
            tenantId: id,
            moduleCode: code,
          }).updateAll({
            enabled,
            validUntilOverride: override,
            ...(enabled &&
              !row.enabled && { enabledAt: now, enabledById: actor.id }),
          });
      } else if (enabled) {
        await TenantModule.create({
          tenantId: id,
          moduleCode: code,
          enabled: true,
          validUntilOverride: override,
          enabledAt: now,
          enabledById: actor.id,
        });
      }
    }

    // Same dates and same modules as before: nothing for the access checks to refresh.
    const after = { ...before, ...period, saved: true } as TenantModulesSetup;
    after.modules = before.modules.map((m) => {
      const want = wanted.get(m.code);
      return {
        ...m,
        enabled: !!want?.enabled,
        validUntilOverride: want?.enabled
          ? (want.validUntilOverride ?? null)
          : null,
      };
    });
    const changed = !before.saved || accessState(before) !== accessState(after);
    const names = (turnedOn: boolean) =>
      after.modules
        .filter(
          (m, i) =>
            m.enabled !== before.modules[i].enabled && m.enabled === turnedOn,
        )
        .map((m) => m.name)
        .join(", ") || undefined;
    await Tenant.where({ id }).updateAll({
      wizardStep: Math.max(tenant.wizardStep, MAX_STEP_AFTER_MODULES),
      ...(changed && { modulesVersion: tenant.modulesVersion + 1 }),
    });
    await auditService.record(
      {
        action: "tenant.modules_updated",
        actorId: actor.id,
        tenantId: id,
        entity: "tenant",
        entityId: id,
        before: before.saved ? modulesSnapshot(before) : undefined,
        after: {
          ...modulesSnapshot(after),
          ...(names(true) && { switchedOn: names(true) }),
          ...(names(false) && { switchedOff: names(false) }),
        },
        request,
      },
      tx,
    );
  });
  log.info("institution modules saved", {
    tenantId: id,
    modulesOn: input.modules.filter((m) => m.enabled).length,
  });
  return { ok: true, data: (await getTenantModules(id, db))! };
};

// Step 3 "Activate institution" (or "Start trial"): checks everything again on the server, then moves the
// draft to provisioning and on to active, with the subscription starting as chosen. Safe to repeat: an
// institution that is already active just answers ok. A failure puts it back to draft with the reason.
export const activateTenant = async (
  id: string,
  input: ActivateTenantInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<TenantDraft>> => {
  const { Tenant, TenantDatabase } = db.orm.public;
  const tenant = await Tenant.where({ id }).first();
  if (!tenant) return { ok: false, error: { code: "NOT_FOUND" } };
  if (tenant.status === "active")
    return { ok: true, data: (await getTenantDraft(id, db))! };
  if (tenant.status !== "draft")
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message:
          tenant.status === "provisioning"
            ? "This institution is being set up already."
            : "Only a draft institution can be activated.",
      },
    };

  // The same checks as the checklist on screen, made again here: the screen is not trusted.
  const setup = (await getTenantModules(id, db))!;
  const problems: string[] = [];
  if (!tenant.name || !tenant.contactEmail)
    problems.push("Complete the institution details.");
  if (config.payment.requiredToActivate && !(await hasVerifiedPayment(id, db)))
    problems.push("Record and verify a payment first.");
  if (!setup.saved) problems.push("Save the modules and validity first.");
  else if (!setup.modules.some((m) => m.enabled))
    problems.push("Switch on at least one module.");
  if (
    input.start === "trial" &&
    input.trialEndsAt &&
    (input.trialEndsAt < setup.validFrom ||
      input.trialEndsAt > setup.validUntil)
  )
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [
          {
            field: "trialEndsAt",
            message: "The trial must end within the validity dates.",
          },
        ],
      },
    };
  const database = await TenantDatabase.where({ tenantId: id }).first();
  if (!database) problems.push("Add the database.");
  else {
    const test = await dbService.testConnection(await dbService.tenantUrl(id));
    await TenantDatabase.where({ tenantId: id }).updateAll({
      health: test.ok ? "connected" : "unreachable",
      lastCheckedAt: new Date(),
      lastError: test.ok ? null : test.error,
    });
    if (!test.ok)
      problems.push(`The database cannot be reached: ${test.error}`);
  }
  if (problems.length)
    return {
      ok: false,
      error: { code: "CONFLICT", message: problems.join(" ") },
    };

  await Tenant.where({ id }).updateAll({ status: "provisioning" });
  try {
    // The tables of the institution's own database are created here once the tenant schema exists
    // (task 10). Until then the checks above are all that is done before it goes live.
    const now = new Date();
    const trial = input.start === "trial";
    await db.transaction(async (tx) => {
      await tx.orm.public.Tenant.where({ id }).updateAll({
        status: "active",
        statusReason: null,
        activatedAt: now,
      });
      await tx.orm.public.Subscription.where({ tenantId: id }).updateAll({
        status: trial ? "trial" : "active",
        isTrial: trial,
        trialEndsAt: trial ? (input.trialEndsAt ?? null) : null,
        statusChangedAt: now,
      });
      await auditService.record(
        {
          action: "tenant.activated",
          actorId: actor.id,
          tenantId: id,
          entity: "tenant",
          entityId: id,
          before: { status: "draft", trial: setup.isTrial },
          after: {
            status: "active",
            trial,
            ...(trial &&
              input.trialEndsAt && { trialEndsAt: input.trialEndsAt }),
          },
          request,
        },
        tx,
      );
    });
  } catch (err) {
    await Tenant.where({ id }).updateAll({
      status: "draft",
      statusReason: "Activation failed. Try again.",
    });
    log.error("institution activation failed", {
      tenantId: id,
      error: err instanceof Error ? err.message : err,
    });
    throw err;
  }
  log.success("institution activated", { tenantId: id, start: input.start });
  return { ok: true, data: (await getTenantDraft(id, db))! };
};

// The detail page of one institution: its data, validity, module count and latest activity.
export const getTenantOverview = async (
  id: string,
  viewerId: string,
  db: PlatformDb = dbService.platform(),
): Promise<TenantOverview | null> => {
  const { Tenant, Subscription, TenantDatabase, TenantModule, Module } =
    db.orm.public;
  const tenant = await Tenant.where({ id }).first();
  if (!tenant) return null;
  const [sub, database, enabled, total, activity, logo, payment] =
    await Promise.all([
      Subscription.where({ tenantId: id }).first(),
      TenantDatabase.where({ tenantId: id }).first(),
      TenantModule.where({ tenantId: id, enabled: true }).aggregate((a) => ({
        n: a.count(),
      })),
      Module.where({ isActive: true }).aggregate((a) => ({ n: a.count() })),
      auditService.list({ tenantId: id, page: 1, pageSize: 5, viewerId }),
      tenant.logoFileId ? storage.link(tenant.logoFileId, db) : null,
      paymentState(id, db),
    ]);
  return {
    id: tenant.id,
    name: tenant.name,
    slug: tenant.slug,
    institutionType: tenant.institutionType,
    status: tenant.status,
    payment,
    statusReason: tenant.statusReason,
    contactEmail: tenant.contactEmail,
    contactPhone: tenant.contactPhone,
    city: tenant.city,
    createdAt: new Date(tenant.createdAt).toISOString(),
    activatedAt: tenant.activatedAt
      ? new Date(tenant.activatedAt).toISOString()
      : null,
    logoUrl: logo?.url ?? null,
    database: database
      ? { host: database.host, health: database.health }
      : null,
    subscription: sub
      ? {
          status: sub.status,
          isTrial: sub.isTrial,
          validFrom: isoDay(sub.validFrom),
          validUntil: isoDay(sub.validUntil),
          trialEndsAt: sub.trialEndsAt ? isoDay(sub.trialEndsAt) : null,
        }
      : null,
    modulesEnabled: enabled.n ?? 0,
    modulesTotal: total.n ?? 0,
    activity: activity.items.map((a) => ({
      message: a.message,
      at: new Date(a.occurredAt).toISOString(),
    })),
  };
};

// "Delete" an institution: it is archived, never removed (its data and history stay). An archived
// institution is blocked everywhere. Safe to repeat.
export const archiveTenant = async (
  id: string,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<{ id: string }>> => {
  const tenant = await db.orm.public.Tenant.where({ id }).first();
  if (!tenant) return { ok: false, error: { code: "NOT_FOUND" } };
  if (tenant.status === "archived") return { ok: true, data: { id } };
  if (tenant.status === "provisioning")
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "This institution is being set up. Try again in a moment.",
      },
    };
  await db.transaction(async (tx) => {
    await tx.orm.public.Tenant.where({ id }).updateAll({
      status: "archived",
      statusReason: "Archived by the Super Admin.",
      archivedAt: new Date(),
    });
    await auditService.record(
      {
        action: "tenant.archived",
        actorId: actor.id,
        tenantId: id,
        entity: "tenant",
        entityId: id,
        before: { status: tenant.status },
        after: { status: "archived" },
        request,
      },
      tx,
    );
  });
  log.info("institution archived", { tenantId: id, was: tenant.status });
  return { ok: true, data: { id } };
};

// Suspend an active institution or resume a suspended one. A suspended institution is blocked at the
// first request gate; its subscription is marked suspended too, and on resume it goes back to what its
// dates say (trial, active, or expired when the end date has passed). Safe to repeat.
export const setTenantStatus = async (
  id: string,
  { action, reason }: TenantStatusInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<{ id: string; status: "active" | "suspended" }>> => {
  const tenant = await db.orm.public.Tenant.where({ id }).first();
  if (!tenant) return { ok: false, error: { code: "NOT_FOUND" } };
  const target = action === "suspend" ? "suspended" : "active";
  if (tenant.status === target)
    return { ok: true, data: { id, status: target } };
  if (tenant.status !== (action === "suspend" ? "active" : "suspended"))
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message:
          action === "suspend"
            ? "Only an active institution can be suspended."
            : "Only a suspended institution can be resumed.",
      },
    };

  const now = new Date();
  await db.transaction(async (tx) => {
    const { Tenant, Subscription } = tx.orm.public;
    await Tenant.where({ id }).updateAll(
      action === "suspend"
        ? {
            status: "suspended",
            statusReason: reason ?? null,
            suspendedAt: now,
          }
        : { status: "active", statusReason: null, suspendedAt: null },
    );
    const sub = await Subscription.where({ tenantId: id }).first();
    // A cancelled subscription stays cancelled; on resume only one this suspended is moved back.
    if (
      sub &&
      (action === "suspend"
        ? sub.status !== "cancelled"
        : sub.status === "suspended")
    ) {
      const status =
        action === "suspend"
          ? "suspended"
          : isoDay(sub.validUntil) < isoDay(now)
            ? "expired"
            : sub.isTrial
              ? "trial"
              : "active";
      if (status !== sub.status)
        await Subscription.where({ tenantId: id }).updateAll({
          status,
          statusChangedAt: now,
        });
    }
    await auditService.record(
      {
        action: action === "suspend" ? "tenant.suspended" : "tenant.resumed",
        actorId: actor.id,
        tenantId: id,
        entity: "tenant",
        entityId: id,
        before: { status: tenant.status, reason: tenant.statusReason },
        after: { status: target, reason: reason ?? null },
        request,
      },
      tx,
    );
  });
  log.info("institution status changed", { tenantId: id, to: target });
  return { ok: true, data: { id, status: target } };
};
