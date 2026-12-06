import type { PlatformDb } from "@/lib/services/db/db.service";

// The part of a request the audit service reads: the client address and browser.
export type AuditRequest = { headers: Headers };

// A database or a transaction. Pass the transaction of your own write so the log row is saved
// or rolled back together with it.
export type AuditDb = Pick<PlatformDb, "orm">;

export type AuditEntry = {
  action: `${string}.${string}`; // what happened, "<thing>.<verb>": tenant.created, auth.sign_in
  module?: string; // area of the app; defaults to the part of `action` before the dot
  result?: "success" | "failed"; // default success
  actorId?: string | null; // platform user who did it; leave out for the system or an unknown user
  tenantId?: string | null; // the institution it concerns, when there is one
  entity?: string; // kind of record changed: "tenant", "subscription", ...
  entityId?: string; // its id
  // Both are objects (a record, or a few fields). Secrets are hidden by field name.
  // Created: give only `after`. Deleted: only `before`. Updated: give both, the full old and new
  // record; only the fields that changed are stored. Other events: `after` holds the details
  // (for example the email of a failed sign-in).
  before?: object;
  after?: object;
  request?: AuditRequest; // gives ip and user agent
  ip?: string; // use instead of `request` when there is none
  userAgent?: string; // same, for the browser
};

// ---- Reading a log back as a sentence ----

// One field that changed.
export type AuditChange = {
  field: string; // as stored: logoUrl
  label: string; // as read: logo url
  from: unknown; // null when the field did not exist before
  to: unknown; // null when the field was removed
};

// A stored log row (or the same fields from an AuditEntry) that you want to describe.
export type AuditRecord = {
  action: string;
  result?: string | null;
  actorId?: string | null;
  entity?: string | null;
  before?: unknown;
  after?: unknown;
};

export type DescribeOptions = {
  actorName?: string | null; // shown instead of "A user"
  viewerId?: string | null; // when it equals the actor, the sentence says "You"
  templates?: Record<string, string>; // extra or replacement templates, by action
};

// ---- Reading the log (for an API or a screen) ----

export type AuditQuery = Pick<DescribeOptions, "viewerId"> & {
  tenantId?: string; // only logs of this institution
  actorId?: string; // only what this user did
  module?: string; // only one area: "tenant", "payment", "auth"
  action?: string; // exactly one action: "tenant.created"
  result?: "success" | "failed";
  from?: Date; // on or after
  to?: Date; // on or before
  page?: number; // starts at 1, default 1
  pageSize?: number; // default 20, at most 100
};

// One log row, ready to send in a response.
export type AuditItem = {
  id: number;
  module: string;
  action: string;
  result: string;
  actorId: string | null;
  actorName: string | null;
  tenantId: string | null;
  entity: string | null;
  entityId: string | null;
  ip: string | null;
  userAgent: string | null;
  occurredAt: Date;
  message: string; // stored sentence with the actor filled in; plain text, escape it before HTML
  before: unknown; // only the fields that changed (see AuditEntry)
  after: unknown;
};
