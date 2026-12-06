import type { ErrorCode, ErrorResponseOptions, FieldError } from "@/lib/services/response/types";

// The Super Admin as the sign-in code needs to see it (a database row fits this shape).
export type PlatformUserRow = {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  status: string;
  mustChangePassword: boolean;
  failedAttempts: number;
  lockedUntil: Date | null;
  sessionVersion: number;
};

// What the browser may see about the signed-in user. Never the hash or counters.
export type PlatformUserView = {
  fullName: string;
  email: string;
  mustChangePassword: boolean;
};

// Who is making the request, stored with the session.
export type RequestContext = { ip: string | null; userAgent: string | null };

// The result of checking a session cookie.
//   ok       signed in, access token still valid
//   expired  a real session of ours whose access token has run out: renew it
//   invalid  no cookie, forged, revoked, signed out everywhere, or the user is not active
export type SessionState =
  | { status: "ok"; user: PlatformUserRow; sessionId: string }
  | { status: "expired"; user: PlatformUserRow; sessionId: string; refreshExpiresAt: Date }
  | { status: "invalid" };

// The new cookie value after a sign-in or a renewal.
export type IssuedSession = { accessToken: string; maxAgeSec: number };

export type Parsed<T> = { ok: true; value: T } | { ok: false; errors: FieldError[] };

// What a failed step tells the route to answer with: the code plus the response service's own options.
export type Failure = { code: ErrorCode } & ErrorResponseOptions;
export type Result<T> = { ok: true; data: T } | { ok: false; error: Failure };
