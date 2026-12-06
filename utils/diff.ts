import type { Json } from "./redact";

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
