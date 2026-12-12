export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

// Any field whose NAME looks like one of these is replaced before the data is stored or logged.
const SENSITIVE = /pass(word|wd)?|secret|token|hash|authorization|cookie|api[-_]?key|private[-_]?key|encrypted|(db|database)[-_]?url|connection[-_]?string|otp/i;

const MAX_DEPTH = 6;
const MAX_STRING = 1000;

// Turns any value into plain JSON that is safe to store: secrets hidden, dates as text, long text
// cut, deep nesting cut. Never returns the original object, so the caller's data is not changed.
export const redact = (value: unknown, depth = 0): Json => {
  if (value === null || value === undefined) return null;
  if (typeof value === "string") return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}...` : value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (depth >= MAX_DEPTH) return "[too deep]";
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, SENSITIVE.test(key) ? "[hidden]" : redact(item, depth + 1)]),
    );
  }
  return null; // functions and symbols are not stored
};

type JsonObject = { [key: string]: Json };

// Keeps only the fields whose value changed, from two cleaned objects. A field that was added or
// removed counts as changed. Used so a log row shows what changed, not the whole record twice.
export const changedFields = (before: JsonObject, after: JsonObject): { before: JsonObject; after: JsonObject } => {
  const changed = { before: {} as JsonObject, after: {} as JsonObject };
  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[key]) === JSON.stringify(after[key])) continue;
    if (key in before) changed.before[key] = before[key];
    if (key in after) changed.after[key] = after[key];
  }
  return changed;
};
