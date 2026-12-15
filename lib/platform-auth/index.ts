import { config } from "@/config";
import { auditService } from "@/lib/services/audit/audit.service";
import type { AuditEntry } from "@/lib/services/audit/types";
import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { jwtService } from "@/lib/services/jwt/jwt.service";
import { logger } from "@/lib/services/logger/logger.service";
import { emailService } from "@/lib/services/email/email.service";
import { otpTemplate } from "@/lib/services/email/templates/otp.template";
import { adminInviteTemplate } from "@/lib/services/email/templates/admin-invite.template";
import { resetPasswordTemplate } from "@/lib/services/email/templates/reset-password.template";
import { redisService } from "@/lib/services/redis/redis.service";
import { clientIp } from "@/utils/ip";
import { randomBytes, randomInt } from "node:crypto";
import { hashPassword, verifyPassword } from "@/utils/password";
import { sha256Hex } from "@/utils/secret";
import type {
  IssuedSession,
  PlatformUserRow,
  PlatformUserView,
  RequestContext,
  Result,
  SessionState,
} from "./types";
import {
  OTP_LENGTH,
  type EmailInput,
  type LoginInput,
  type OtpInput,
  type ResetPasswordInput,
} from "./validation";

// Super Admin sign-in: the main logic only. It knows nothing about requests, responses or cookies.
// The routes in app/api/platform/auth/ read the request, call these functions and build the response.

export {
  parseEmail,
  parseLogin,
  parseOtp,
  parseResetPassword,
} from "./validation";
export type {
  PlatformUserRow,
  PlatformUserView,
  RequestContext,
} from "./types";

const log = logger.child("platform-auth");

type Db = Pick<PlatformDb, "orm">;

const {
  cookieName,
  secureCookie,
  maxFailedAttempts,
  lockMinutes,
  homePath,
  otpMinutes,
  otpMaxAttempts,
  resendSeconds,
  resetMinutes,
  resetPasswordPath,
} = config.jwt.platform;
const REALM = "platform"; // a tenant token can never be taken for a Super Admin token
const TOUCH_AFTER_MS = 60_000; // last_used_at is written at most once a minute
const INVALID_CODE = "Invalid or expired code.";
const INVALID_LINK = "This link is invalid or has expired.";
const INVALID_LOGIN = "Invalid email or password."; // same text for an unknown email and a wrong password
const MAX_USER_AGENT = 255;

export const SESSION_COOKIE = cookieName;

export const toView = (user: PlatformUserRow): PlatformUserView => ({
  fullName: user.fullName,
  email: user.email,
  mustChangePassword: user.mustChangePassword,
});

// Who is calling, from the request headers. Stored with the session and the audit log.
export const contextOf = (headers: Headers): RequestContext => ({
  ip: clientIp(headers),
  userAgent: headers.get("user-agent")?.slice(0, MAX_USER_AGENT) ?? null,
});

// Where to send the browser after a renewal: a path inside /platform only, never another site.
export const safeNext = (next: string | null): string =>
  next && next.startsWith("/platform") && !next.startsWith("//")
    ? next
    : homePath;

// Both tokens of one session. Only their SHA-256 hashes are stored; the browser gets the access token only.
const issue = (user: PlatformUserRow) => {
  const claims = { sub: user.id, sv: user.sessionVersion, realm: REALM };
  const access = jwtService.generate(claims, "access");
  const refresh = jwtService.generate(claims, "refresh");
  return {
    access,
    refresh,
    accessExpiresAt: new Date(jwtService.verify(access, "access")!.exp * 1000),
    refreshExpiresAt: new Date(
      jwtService.verify(refresh, "refresh")!.exp * 1000,
    ),
  };
};

const cookieLifetime = (refreshExpiresAt: Date) =>
  Math.max(0, Math.floor((refreshExpiresAt.getTime() - Date.now()) / 1000));

// A new session (one auth_tokens row) for a user who just proved who they are.
const createSession = async (
  db: Db,
  user: PlatformUserRow,
  ctx: RequestContext,
): Promise<IssuedSession> => {
  const t = issue(user);
  await db.orm.public.AuthToken.create({
    userId: user.id,
    accessTokenHash: sha256Hex(t.access),
    refreshTokenHash: sha256Hex(t.refresh),
    accessExpiresAt: t.accessExpiresAt,
    refreshExpiresAt: t.refreshExpiresAt,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    lastUsedAt: new Date(),
  });
  return {
    accessToken: t.access,
    maxAgeSec: cookieLifetime(t.refreshExpiresAt),
  };
};

// Checks the session cookie against the database: the token must be ours, its session must not
// be revoked, and the user must still be active with the same session_version.
export const checkSession = async (
  token: string | undefined,
  db: Db = dbService.platform(),
): Promise<SessionState> => {
  if (!token) return { status: "invalid" };
  const live = jwtService.verify(token, "access");
  const claims =
    live ?? jwtService.verify(token, "access", { ignoreExpiration: true });
  if (!claims || claims.realm !== REALM) return { status: "invalid" };

  const orm = db.orm.public;
  const session = await orm.AuthToken.where({
    accessTokenHash: sha256Hex(token),
  }).first();
  if (!session || session.revokedAt) return { status: "invalid" };
  const user = await orm.PlatformUser.first({ id: session.userId });
  if (!user || user.status !== "active" || user.sessionVersion !== claims.sv)
    return { status: "invalid" };

  if (!live || session.accessExpiresAt <= new Date()) {
    return {
      status: "expired",
      user,
      sessionId: session.id,
      refreshExpiresAt: session.refreshExpiresAt,
    };
  }
  if (
    !session.lastUsedAt ||
    Date.now() - session.lastUsedAt.getTime() > TOUCH_AFTER_MS
  ) {
    await orm.AuthToken.where({ id: session.id }).updateAll({
      lastUsedAt: new Date(),
    });
  }
  return { status: "ok", user, sessionId: session.id };
};

// Renews an expired (or still valid) session while its refresh window is open: new tokens, the old
// ones stop working. Returns null when the session is gone, revoked or past its refresh window.
export const renewSession = async (
  token: string | undefined,
  db: Db = dbService.platform(),
): Promise<{ user: PlatformUserRow; session: IssuedSession } | null> => {
  const state = await checkSession(token, db);
  if (state.status === "invalid") return null;
  const refreshExpiresAt =
    state.status === "expired" ? state.refreshExpiresAt : null;
  const orm = db.orm.public;
  const row = await orm.AuthToken.where({ id: state.sessionId }).first();
  if (
    !row ||
    row.refreshExpiresAt <= new Date() ||
    (refreshExpiresAt && refreshExpiresAt <= new Date())
  )
    return null;

  const t = issue(state.user);
  await orm.AuthToken.where({ id: row.id }).updateAll({
    accessTokenHash: sha256Hex(t.access),
    refreshTokenHash: sha256Hex(t.refresh),
    accessExpiresAt: t.accessExpiresAt,
    refreshExpiresAt: t.refreshExpiresAt,
    lastUsedAt: new Date(),
  });
  return {
    user: state.user,
    session: {
      accessToken: t.access,
      maxAgeSec: cookieLifetime(t.refreshExpiresAt),
    },
  };
};

// Ends the session this cookie belongs to. Safe to call with an unknown or already revoked token.
export const revokeSession = async (
  token: string,
  db: Db = dbService.platform(),
): Promise<void> => {
  await db.orm.public.AuthToken.where({
    accessTokenHash: sha256Hex(token),
  }).updateAll({ revokedAt: new Date() });
};

// Ends every open session of a user (password change, sign out everywhere).
export const revokeAllSessions = async (
  db: Db,
  userId: string,
): Promise<void> => {
  await db.orm.public.AuthToken.where({ userId })
    .where((r) => r.revokedAt.isNull())
    .updateAll({ revokedAt: new Date() });
};

type CookieParts = [
  name: string,
  value: string,
  options: {
    httpOnly: true;
    secure: boolean;
    sameSite: "lax";
    path: string;
    maxAge: number;
  },
];

// The cookie carries the access token only. HttpOnly keeps scripts away from it; SameSite=Lax
// keeps other sites from sending it on a write. A route sets it: `res.cookies.set(...sessionCookie(session))`.
export const sessionCookie = (session: IssuedSession): CookieParts => [
  cookieName,
  session.accessToken,
  {
    httpOnly: true,
    secure: secureCookie,
    sameSite: "lax",
    path: "/",
    maxAge: session.maxAgeSec,
  },
];

export const clearedSessionCookie = (): CookieParts =>
  sessionCookie({ accessToken: "", maxAgeSec: 0 });

// A hash to compare against when the email is unknown, so "no such user" takes as long as "wrong password".
let dummyHash: Promise<string> | undefined;
const dummy = () => (dummyHash ??= hashPassword(crypto.randomUUID()));

const audit = (
  ctx: RequestContext,
  entry: AuditEntry,
  db?: Parameters<typeof auditService.record>[1],
) =>
  auditService.record(
    {
      ...entry,
      ip: ctx.ip ?? undefined,
      userAgent: ctx.userAgent ?? undefined,
    },
    db,
  );

const locked = (until: Date): Result<never> => {
  const minutes = Math.max(
    1,
    Math.ceil((until.getTime() - Date.now()) / 60_000),
  );
  return {
    ok: false,
    error: {
      code: "TOO_MANY_REQUESTS",
      message: `Too many failed attempts. Try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
      headers: { "Retry-After": String(minutes * 60) },
    },
  };
};

// Counts a wrong password. At the limit the account locks for a while and the counter starts again.
const registerFailure = async (
  user: PlatformUserRow,
  ctx: RequestContext,
): Promise<void> => {
  const attempts = user.failedAttempts + 1;
  const lock = attempts >= maxFailedAttempts;
  await dbService
    .platform()
    .orm.public.PlatformUser.where({ id: user.id })
    .updateAll(
      lock
        ? {
            failedAttempts: 0,
            lockedUntil: new Date(Date.now() + lockMinutes * 60_000),
          }
        : { failedAttempts: attempts },
    );
  log.warn("wrong password", { userId: user.id, attempts });
  await audit(ctx, {
    action: "auth.failed_sign_in",
    result: "failed",
    actorId: user.id,
    after: { email: user.email },
  });
  if (lock) {
    log.warn("account locked after failed attempts", {
      userId: user.id,
      lockMinutes,
    });
    await audit(ctx, {
      action: "auth.locked",
      result: "failed",
      actorId: user.id,
      entity: "platform_user",
      entityId: user.id,
      after: { lockMinutes },
    });
  }
};

// Email and password in, a new session out. A wrong email, a wrong password and a disabled account all
// give the same answer, so nobody can learn which emails exist.
export const signIn = async (
  { email, password }: LoginInput,
  ctx: RequestContext,
): Promise<Result<{ user: PlatformUserRow; session: IssuedSession }>> => {
  const db = dbService.platform();
  const user = await db.orm.public.PlatformUser.where({ email }).first();
  const invalid: Result<never> = {
    ok: false,
    error: { code: "UNAUTHORIZED", message: INVALID_LOGIN },
  };

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    log.warn("sign-in refused, account locked", { userId: user.id });
    await audit(ctx, {
      action: "auth.failed_sign_in",
      result: "failed",
      actorId: user.id,
      after: { email, reason: "account locked" },
    });
    return locked(user.lockedUntil);
  }

  const passwordOk = await verifyPassword(
    password,
    user?.passwordHash ?? (await dummy()),
  );
  if (!user) {
    log.warn("sign-in with unknown email");
    await audit(ctx, {
      action: "auth.failed_sign_in",
      result: "failed",
      after: { email },
    });
    return invalid;
  }
  if (!passwordOk) {
    await registerFailure(user, ctx);
    return invalid;
  }
  if (user.status !== "active") {
    log.warn("sign-in refused, account not active", {
      userId: user.id,
      status: user.status,
    });
    await audit(ctx, {
      action: "auth.failed_sign_in",
      result: "failed",
      actorId: user.id,
      after: { email, reason: `account ${user.status}` },
    });
    return invalid;
  }

  return completeSignIn(user, ctx, "password");
};

// The user has proved who they are (password or emailed code): clear the counters, open the session, log it.
const completeSignIn = async (
  user: PlatformUserRow,
  ctx: RequestContext,
  method: "password" | "otp",
): Promise<Result<{ user: PlatformUserRow; session: IssuedSession }>> => {
  const db = dbService.platform();
  await db.orm.public.PlatformUser.where({ id: user.id }).updateAll({
    failedAttempts: 0,
    lockedUntil: null,
    lastSignInAt: new Date(),
  });
  const session = await createSession(db, user, ctx);
  log.info("signed in", { userId: user.id, method });
  await audit(ctx, {
    action: "auth.sign_in",
    actorId: user.id,
    entity: "platform_user",
    entityId: user.id,
    after: { method },
  });
  return { ok: true, data: { user, session } };
};

// ---- Sign in with an emailed code, and password reset by emailed link ----
// Codes and links live in Redis (short expiry, hashed), not in the database.

const otpKey = (userId: string) => `platform-auth:otp:${userId}`;
const otpTriesKey = (userId: string) => `platform-auth:otp-tries:${userId}`;
const resendKey = (kind: "otp" | "reset", userId: string) =>
  `platform-auth:${kind}-resend:${userId}`;
const resetKey = (tokenHash: string) => `platform-auth:reset:${tokenHash}`;
const resetOfKey = (userId: string) => `platform-auth:reset-of:${userId}`;

const findActive = async (email: string) => {
  const user = await dbService
    .platform()
    .orm.public.PlatformUser.where({ email })
    .first();
  return user && user.status === "active" ? user : null;
};

// Emails a 6-digit sign-in code. The answer never tells whether the email exists, a mail that cannot
// be sent is only logged, and a second request inside the resend time is ignored.
export const requestOtp = async ({ email }: EmailInput): Promise<void> => {
  const user = await findActive(email);
  if (!user || (user.lockedUntil && user.lockedUntil > new Date())) {
    log.warn("sign-in code asked for an unknown, inactive or locked account");
    return;
  }
  if ((await redisService.incr(resendKey("otp", user.id), resendSeconds)) > 1)
    return;

  const code = String(randomInt(0, 10 ** OTP_LENGTH)).padStart(OTP_LENGTH, "0");
  await redisService.set(otpKey(user.id), sha256Hex(`${user.id}:${code}`), {
    ttlSec: otpMinutes * 60,
  });
  await redisService.del(otpTriesKey(user.id));
  try {
    await emailService.send({
      to: user.email,
      ...otpTemplate({ name: user.fullName, code, minutes: otpMinutes }),
    });
    log.info("sign-in code sent", { userId: user.id });
  } catch (err) {
    log.error("sign-in code mail failed", {
      userId: user.id,
      error: err instanceof Error ? err.message : err,
    });
  }
};

// The code is checked a few times only; after that it is thrown away and a new one must be asked for.
export const signInWithOtp = async (
  { email, code }: OtpInput,
  ctx: RequestContext,
): Promise<Result<{ user: PlatformUserRow; session: IssuedSession }>> => {
  const invalid: Result<never> = {
    ok: false,
    error: { code: "UNAUTHORIZED", message: INVALID_CODE },
  };
  const user = await findActive(email);
  if (!user) {
    await audit(ctx, {
      action: "auth.failed_sign_in",
      result: "failed",
      after: { email, reason: "code, unknown account" },
    });
    return invalid;
  }
  if (user.lockedUntil && user.lockedUntil > new Date())
    return locked(user.lockedUntil);

  const tries = await redisService.incr(otpTriesKey(user.id), otpMinutes * 60);
  const stored = await redisService.get<string>(otpKey(user.id));
  if (tries > otpMaxAttempts || stored !== sha256Hex(`${user.id}:${code}`)) {
    if (tries >= otpMaxAttempts) await redisService.del(otpKey(user.id));
    log.warn("wrong sign-in code", { userId: user.id, tries });
    await audit(ctx, {
      action: "auth.failed_sign_in",
      result: "failed",
      actorId: user.id,
      after: { email, reason: "wrong code" },
    });
    return invalid;
  }

  await redisService.del(otpKey(user.id));
  await redisService.del(otpTriesKey(user.id));
  return completeSignIn(user, ctx, "otp");
};

// Stores a one-time link token for this user (a new link replaces the old one) and returns the link.
// Only the hash of the token is kept.
const createResetLink = async (userId: string): Promise<string> => {
  const token = randomBytes(32).toString("hex"); // only its hash is stored
  const hash = sha256Hex(token);
  const older = await redisService.get<string>(resetOfKey(userId));
  if (older) await redisService.del(resetKey(older)); // a new link replaces the old one
  await redisService.set(resetKey(hash), userId, {
    ttlSec: resetMinutes * 60,
  });
  await redisService.set(resetOfKey(userId), hash, {
    ttlSec: resetMinutes * 60,
  });

  return `${config.email.appUrl}${resetPasswordPath}?token=${token}`;
};

// Emails a one-time link to set a new password. Same quiet answer as requestOtp.
export const forgotPassword = async (
  { email }: EmailInput,
  ctx: RequestContext,
): Promise<void> => {
  const user = await findActive(email);
  if (!user) {
    log.warn("password reset asked for an unknown or inactive account");
    return;
  }
  if ((await redisService.incr(resendKey("reset", user.id), resendSeconds)) > 1)
    return;

  const link = await createResetLink(user.id);
  try {
    await emailService.send({
      to: user.email,
      ...resetPasswordTemplate({
        name: user.fullName,
        link,
        minutes: resetMinutes,
      }),
    });
    log.info("password reset link sent", { userId: user.id });
  } catch (err) {
    log.error("password reset mail failed", {
      userId: user.id,
      error: err instanceof Error ? err.message : err,
    });
  }
  await audit(ctx, {
    action: "auth.password_reset_requested",
    actorId: user.id,
    entity: "platform_user",
    entityId: user.id,
    after: { email: user.email },
  });
};

// Emails a password link to a platform admin on request of another admin: "invite" for a person who has not
// set a password yet, "reset" for an active one. Not throttled (an admin asked for it). Answers whether the
// mail went out; a failure is logged.
export const sendPasswordLink = async (
  user: { id: string; email: string; fullName: string },
  kind: "invite" | "reset",
  invitedBy: string | null,
): Promise<boolean> => {
  const link = await createResetLink(user.id);
  try {
    await emailService.send({
      to: user.email,
      ...(kind === "invite"
        ? adminInviteTemplate({
            name: user.fullName,
            link,
            minutes: resetMinutes,
            invitedBy,
          })
        : resetPasswordTemplate({
            name: user.fullName,
            link,
            minutes: resetMinutes,
          })),
    });
    log.info("password link sent", { userId: user.id, kind });
    return true;
  } catch (err) {
    log.error("password link mail failed", {
      userId: user.id,
      kind,
      error: err instanceof Error ? err.message : err,
    });
    return false;
  }
};

// Sets the new password from the emailed link. The link works once. Every session ends and the account
// is unlocked; the user then signs in with the new password.
export const resetPassword = async (
  { token, newPassword }: ResetPasswordInput,
  ctx: RequestContext,
): Promise<Result<null>> => {
  const hash = sha256Hex(token);
  const userId = await redisService.get<string>(resetKey(hash));
  const user = userId
    ? await dbService.platform().orm.public.PlatformUser.first({ id: userId })
    : null;
  // An invited admin sets the first password through the same link and becomes active.
  if (!user || (user.status !== "active" && user.status !== "invited")) {
    log.warn("password reset with an invalid or used link");
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        details: [{ field: "token", message: INVALID_LINK }],
      },
    };
  }

  const passwordHash = await hashPassword(newPassword);
  await dbService.platform().transaction(async (tx) => {
    await tx.orm.public.PlatformUser.where({ id: user.id }).updateAll({
      passwordHash,
      status: "active",
      mustChangePassword: false,
      sessionVersion: user.sessionVersion + 1,
      failedAttempts: 0,
      lockedUntil: null,
    });
    await revokeAllSessions(tx, user.id);
    await audit(
      ctx,
      {
        action: "auth.password_reset",
        actorId: user.id,
        entity: "platform_user",
        entityId: user.id,
      },
      tx,
    );
  });
  await redisService.del(resetKey(hash));
  await redisService.del(resetOfKey(user.id));
  log.info("password reset, all sessions revoked", { userId: user.id });
  return { ok: true, data: null };
};

// Ends the session behind this cookie. Safe to call with no cookie or an unknown one.
export const signOut = async (
  token: string | undefined,
  ctx: RequestContext,
): Promise<void> => {
  if (!token) return;
  const state = await checkSession(token);
  await revokeSession(token);
  if (state.status !== "invalid") {
    log.info("signed out", { userId: state.user.id });
    await audit(ctx, {
      action: "auth.sign_out",
      actorId: state.user.id,
      entity: "platform_user",
      entityId: state.user.id,
    });
  }
};

// For every platform API: the signed-in user behind this cookie, or the failure to answer with. A user
// who still has to change the temporary password is refused, except where `allowMustChange` is set.
export const authenticate = async (
  token: string | undefined,
  { allowMustChange = false } = {},
): Promise<Result<{ user: PlatformUserRow }>> => {
  const state = await checkSession(token);
  if (state.status === "invalid")
    return { ok: false, error: { code: "UNAUTHORIZED" } };
  if (state.status === "expired") {
    return { ok: false, error: { code: "SESSION_EXPIRED" } };
  }
  if (state.user.mustChangePassword && !allowMustChange) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Change your password before continuing.",
      },
    };
  }
  return { ok: true, data: { user: state.user } };
};
