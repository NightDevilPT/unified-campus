import { dbService } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { changedFields } from "@/utils/diff";
import { clientIp } from "@/utils/ip";
import { redact, type Json } from "@/utils/redact";
import { capitalize, formatValue, humanize, joinList } from "@/utils/text";
import { messageTemplates } from "./messages";
import type { AuditChange, AuditDb, AuditEntry, AuditItem, AuditQuery, AuditRecord, DescribeOptions } from "./types";

const log = logger.child("audit");

const MAX_USER_AGENT = 255;
const MAX_SHOWN_CHANGES = 5;
const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;
const ACTOR = "{actor}"; // stands for the actor in a stored message

type JsonObject = { [key: string]: Json };

// Writes the one history table (audit_logs) of the platform database, for every module.
// Append-only: this service only inserts. Secrets (passwords, tokens, hashes, encrypted URLs)
// are hidden by field name before anything is stored.
//
// Failure rule: on its own, a failed write is logged and never breaks the request. When you pass
// `db` (the transaction of your own write), a failed write throws, so the change and its log
// are saved or rolled back together. Use the transaction form for changes that must be audited.
//
//   await auditService.record({ action: "tenant.created", actorId: admin.id, tenantId: tenant.id,
//     entity: "tenant", entityId: tenant.id, after: tenant, request });
//   await auditService.record({ action: "auth.failed_sign_in", result: "failed", after: { email }, request });
export class AuditService {
  async record(entry: AuditEntry, db?: AuditDb): Promise<void> {
    try {
      const target = db ?? dbService.platform();
      const { before, after } = this.values(entry);
      // The sentence is built once, here, from the cleaned values. "{actor}" is filled in when read.
      const message = this.describe({ ...entry, before, after }, { actorName: ACTOR });
      await target.orm.public.AuditLog.create({
        module: entry.module ?? entry.action.split(".")[0],
        action: entry.action,
        message,
        result: entry.result ?? "success",
        actorId: entry.actorId ?? null,
        tenantId: entry.tenantId ?? null,
        entity: entry.entity ?? null,
        entityId: entry.entityId ?? null,
        before,
        after,
        ip: entry.ip ?? (entry.request ? clientIp(entry.request.headers) : null),
        userAgent: entry.request?.headers.get("user-agent")?.slice(0, MAX_USER_AGENT) ?? null,
        occurredAt: new Date(),
      });
    } catch (err) {
      log.error("audit log could not be written", {
        action: entry.action,
        error: err instanceof Error ? err.message : err,
      });
      if (db) throw err; // inside the caller's transaction: let it roll back
    }
  }

  // Reads logs for an API or a screen: filtered, newest first, paginated. Each row carries the
  // stored message with "{actor}" replaced by "You" (the viewer), the actor's name, or "A user".
  // No sentence is built here. Send it with response.list(items, { page, pageSize, total }).
  //   const { items, ...page } = await auditService.list({ tenantId, module: "payment", page: 2, viewerId: user.id });
  async list(query: AuditQuery = {}, db?: AuditDb): Promise<{ items: AuditItem[]; page: number; pageSize: number; total: number }> {
    const page = Math.max(1, Math.floor(query.page ?? 1));
    const pageSize = Math.min(MAX_PAGE_SIZE, Math.max(1, Math.floor(query.pageSize ?? DEFAULT_PAGE_SIZE)));
    const { tenantId, actorId, module, action, result, from, to } = query;

    let logs = (db ?? dbService.platform()).orm.public.AuditLog.where((r) => r.id.isNotNull());
    if (tenantId) logs = logs.where({ tenantId });
    if (actorId) logs = logs.where({ actorId });
    if (module) logs = logs.where({ module });
    if (action) logs = logs.where({ action });
    if (result) logs = logs.where({ result });
    if (from) logs = logs.where((r) => r.occurredAt.gte(from));
    if (to) logs = logs.where((r) => r.occurredAt.lte(to));

    const [{ total }, rows] = await Promise.all([
      logs.aggregate((a) => ({ total: a.count() })),
      logs
        .include("actor", (actor) => actor.select("id", "fullName"))
        .orderBy([(r) => r.occurredAt.desc(), (r) => r.id.desc()])
        .limit(pageSize)
        .offset((page - 1) * pageSize)
        .all(),
    ]);

    const items = rows.map((row): AuditItem => {
      const actorName = row.actor?.fullName ?? null;
      const who = row.actorId && row.actorId === query.viewerId ? "You" : (actorName ?? "A user");
      return {
        id: row.id,
        module: row.module,
        action: row.action,
        result: row.result,
        actorId: row.actorId,
        actorName,
        tenantId: row.tenantId,
        entity: row.entity,
        entityId: row.entityId,
        ip: row.ip,
        userAgent: row.userAgent,
        occurredAt: row.occurredAt,
        message: row.message.replaceAll(ACTOR, who),
        before: row.before,
        after: row.after,
      };
    });
    return { items, page, pageSize, total: total ?? 0 };
  }

  // The fields that differ between two objects, as a list. Works on raw objects or on the
  // before/after of a stored row. Secrets are hidden, so a hidden field never shows its value.
  //   auditService.changes({ status: "draft" }, { status: "active" })
  //   -> [{ field: "status", label: "status", from: "draft", to: "active" }]
  changes(before?: unknown, after?: unknown): AuditChange[] {
    const old = this.asObject(before);
    const next = this.asObject(after);
    const changed = changedFields(old, next);
    const fields = [...new Set([...Object.keys(changed.after), ...Object.keys(changed.before)])];
    return fields.map((field) => ({
      field,
      label: humanize(field),
      from: changed.before[field] ?? null,
      to: changed.after[field] ?? null,
    }));
  }

  // One readable sentence for a log row, for an API response or an email. Plain text: escape it
  // (escapeHtml) before putting it in HTML.
  //   describe(row, { actorName: "Asha", viewerId })
  //   -> 'You changed status from "draft" to "active" and logo url from empty to "x.png" on the tenant.'
  // Order of choice: a template for the action (./messages.ts or options.templates), else a
  // generic sentence built from the action and the changes.
  describe(record: AuditRecord, options: DescribeOptions = {}): string {
    const actor = this.actorLabel(record, options);
    const changes = this.changes(record.before, record.after);
    const verb = humanize(record.action.split(".").slice(1).join(" "));
    const subject = record.entity ?? humanize(record.action.split(".")[0]);

    const template = options.templates?.[record.action] ?? messageTemplates[record.action];
    let sentence: string;
    if (template) {
      sentence = this.fill(template, { actor, entity: subject, action: record.action, changes: this.changeText(changes) }, record);
    } else if (record.before && record.after && changes.length) {
      sentence = `${actor} changed ${this.changeText(changes)} on the ${subject}.`;
    } else {
      sentence = `${actor} ${verb} the ${subject}.`;
    }
    return record.result === "failed" && !template ? `${sentence.slice(0, -1)} (failed).` : sentence;
  }

  // "status from "draft" to "active" and logo url from empty to "x.png"", at most 5 fields.
  private changeText(changes: AuditChange[]): string {
    const shown = changes
      .slice(0, MAX_SHOWN_CHANGES)
      .map((c) => `${c.label} from ${formatValue(c.from)} to ${formatValue(c.to)}`);
    const more = changes.length - shown.length;
    return joinList(more > 0 ? [...shown, `${more} more ${more === 1 ? "field" : "fields"}`] : shown);
  }

  private actorLabel({ actorId }: AuditRecord, { actorName, viewerId }: DescribeOptions): string {
    if (!actorId) return "System"; // a job or webhook has no user, whatever name was passed
    if (viewerId === actorId) return "You";
    return actorName || "A user";
  }

  // Fills {actor}, {changes}, ... and {after.email} / {before.status}. A missing value reads "unknown".
  private fill(template: string, values: Record<string, string>, record: AuditRecord): string {
    const stored = { before: this.asObject(record.before), after: this.asObject(record.after) };
    const text = template.replace(/\{(\w+)(?:\.(\w+))?\}/g, (_, name: string, field?: string) => {
      if (field && (name === "before" || name === "after")) {
        const value = stored[name][field];
        return value === undefined || value === null ? "unknown" : String(value);
      }
      return values[name] ?? "unknown";
    });
    return capitalize(text);
  }

  private asObject(value: unknown): JsonObject {
    return value && typeof value === "object" && !Array.isArray(value) ? (redact(value) as JsonObject) : {};
  }

  // Cleans before/after into plain JSON (secrets hidden). With both given, only changed fields stay.
  private values({ before, after }: AuditEntry): { before: JsonObject | null; after: JsonObject | null } {
    const cleanBefore = before ? (redact(before) as JsonObject) : null;
    const cleanAfter = after ? (redact(after) as JsonObject) : null;
    return cleanBefore && cleanAfter ? changedFields(cleanBefore, cleanAfter) : { before: cleanBefore, after: cleanAfter };
  }
}

export const auditService = new AuditService();
