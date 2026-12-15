import { randomBytes } from "node:crypto";
import {
  revokeAllSessions,
  sendPasswordLink,
  type PlatformUserRow,
} from "@/lib/platform-auth";
import type { Result } from "@/lib/platform-auth/types";
import { auditService } from "@/lib/services/audit/audit.service";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { hashPassword } from "@/utils/password";
import { likePattern } from "@/utils/text";
import type {
  AdminChangeResult,
  AdminStatus,
  AdminView,
  CreateAdminResult,
} from "./types";
import type {
  AdminActionInput,
  AdminListInput,
  CreateAdminInput,
} from "./validation";

const log = logger.child("platform-admins");

type Actor = { id: string; fullName?: string };
type Req = { headers: Headers };
type AdminRow = Pick<
  PlatformUserRow,
  "id" | "fullName" | "email" | "status"
> & { phone: string | null; lastSignInAt: Date | null };

const viewOf = (row: AdminRow, viewerId: string): AdminView => ({
  id: row.id,
  fullName: row.fullName,
  email: row.email,
  phone: row.phone,
  status: row.status as AdminStatus,
  lastSignInAt: row.lastSignInAt
    ? new Date(row.lastSignInAt).toISOString()
    : null,
  isSelf: row.id === viewerId,
});

// One page of platform admins, newest first. Never carries the password hash or counters.
export const listAdmins = async (
  { search, status, page, pageSize }: AdminListInput,
  viewerId: string,
  db: PlatformDb = dbService.platform(),
) => {
  let users = db.orm.public.PlatformUser.where((r) => r.id.isNotNull());
  if (status) users = users.where({ status });
  if (search) {
    // Name or email: two small lookups, then the union of their ids.
    const { PlatformUser } = db.orm.public;
    const [byName, byEmail] = await Promise.all([
      PlatformUser.where((r) => r.fullName.ilike(likePattern(search))).all(),
      PlatformUser.where((r) => r.email.ilike(likePattern(search))).all(),
    ]);
    const ids = [...new Set([...byName, ...byEmail].map((u) => u.id))];
    if (!ids.length)
      return { items: [] as AdminView[], page, pageSize, total: 0 };
    users = users.where((r) => r.id.in(ids));
  }
  const [{ total }, rows] = await Promise.all([
    users.aggregate((a) => ({ total: a.count() })),
    users
      .orderBy([(r) => r.createdAt.desc(), (r) => r.id.desc()])
      .limit(pageSize)
      .offset((page - 1) * pageSize)
      .all(),
  ]);
  return {
    items: rows.map((r) => viewOf(r, viewerId)),
    page,
    pageSize,
    total: total ?? 0,
  };
};

// Adds a platform admin as "invited" with a random password nobody knows, then emails the invite link where
// they choose their own password (passwords only ever change through an emailed link). A mail that cannot be
// sent does not undo the account: the invite can be sent again from the row menu.
export const createAdmin = async (
  input: CreateAdminInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<CreateAdminResult>> => {
  const { PlatformUser } = db.orm.public;
  if (await PlatformUser.where({ email: input.email }).first())
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [
          {
            field: "email",
            message: "An admin with this email already exists.",
          },
        ],
      },
    };

  const passwordHash = await hashPassword(randomBytes(32).toString("hex"));
  const created = await db.transaction(async (tx) => {
    const row = await tx.orm.public.PlatformUser.create({
      fullName: input.fullName,
      email: input.email,
      phone: input.phone ?? null,
      passwordHash,
      status: "invited",
      mustChangePassword: true,
      createdById: actor.id,
    });
    await auditService.record(
      {
        action: "admin.created",
        actorId: actor.id,
        entity: "platform_user",
        entityId: row.id,
        after: { fullName: row.fullName, email: row.email, phone: row.phone },
        request,
      },
      tx,
    );
    return row;
  });

  const inviteSent = await sendPasswordLink(
    created,
    "invite",
    actor.fullName ?? null,
  );
  log.info("platform admin added", { adminId: created.id, inviteSent });
  return {
    ok: true,
    data: { admin: viewOf(created, actor.id), inviteSent },
  };
};

const conflict = (message: string): Result<never> => ({
  ok: false,
  error: { code: "CONFLICT", message },
});

// A row action. Disabling ends every session of that admin at once. At least one active admin must remain,
// and nobody can disable their own account. Repeating a disable or an enable answers ok.
export const changeAdmin = async (
  id: string,
  { action }: AdminActionInput,
  actor: Actor,
  request: Req,
  db: PlatformDb = dbService.platform(),
): Promise<Result<AdminChangeResult>> => {
  const { PlatformUser } = db.orm.public;
  const admin = await PlatformUser.where({ id }).first();
  if (!admin) return { ok: false, error: { code: "NOT_FOUND" } };
  const done = (row: AdminRow, emailed: boolean | null = null) => ({
    ok: true as const,
    data: { admin: viewOf(row, actor.id), emailed },
  });
  const audit = (name: string, tx?: Pick<PlatformDb, "orm">) =>
    auditService.record(
      {
        action: `admin.${name}`,
        actorId: actor.id,
        entity: "platform_user",
        entityId: id,
        after: { email: admin.email },
        request,
      },
      tx,
    );

  if (action === "disable") {
    if (admin.status === "disabled") return done(admin);
    if (admin.id === actor.id)
      return conflict("You cannot disable your own account.");
    if (admin.status === "active") {
      const others = await PlatformUser.where({ status: "active" })
        .where((r) => r.id.neq(id))
        .aggregate((a) => ({ n: a.count() }));
      if ((others.n ?? 0) < 1)
        return conflict("At least one active platform admin must remain.");
    }
    const updated = await db.transaction(async (tx) => {
      await tx.orm.public.PlatformUser.where({ id }).updateAll({
        status: "disabled",
        sessionVersion: admin.sessionVersion + 1,
      });
      await revokeAllSessions(tx, id);
      await audit("disabled", tx);
      return { ...admin, status: "disabled" };
    });
    log.info("platform admin disabled", { adminId: id });
    return done(updated);
  }

  if (action === "enable") {
    if (admin.status !== "disabled") return done(admin);
    // Someone who never signed in is still waiting to choose a password.
    const status = admin.lastSignInAt ? "active" : "invited";
    await db.transaction(async (tx) => {
      await tx.orm.public.PlatformUser.where({ id }).updateAll({ status });
      await audit("enabled", tx);
    });
    log.info("platform admin enabled", { adminId: id, status });
    return done({ ...admin, status });
  }

  if (action === "reset_password") {
    if (admin.status !== "active")
      return conflict("Only an active admin can get a password reset link.");
    const emailed = await sendPasswordLink(admin, "reset", null);
    await audit("password_reset_sent");
    return done(admin, emailed);
  }

  // resend_invite
  if (admin.status !== "invited")
    return conflict("This admin already has a password.");
  const emailed = await sendPasswordLink(
    admin,
    "invite",
    actor.fullName ?? null,
  );
  await audit("invite_resent");
  return done(admin, emailed);
};
