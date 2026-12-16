import { z } from "zod";
import {
  blankAsUndefined,
  databaseUrlSchema,
  optionalText,
  run,
} from "@/lib/tenants/validation";

export const DB_HEALTHS = ["unknown", "connected", "unreachable"] as const;

// Query string of GET /api/platform/databases. An empty value counts as "not set".
export const databaseListSchema = z.object({
  search: optionalText(100),
  health: blankAsUndefined(z.enum(DB_HEALTHS, "Unknown health.")),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
});
export type DatabaseListInput = z.infer<typeof databaseListSchema>;

// Replace the database URL of one institution.
export const replaceUrlSchema = z.object({ databaseUrl: databaseUrlSchema });
export type ReplaceUrlInput = z.infer<typeof replaceUrlSchema>;
export type ReplaceUrlBody = z.input<typeof replaceUrlSchema>;

export const parseDatabaseList = (query: unknown) =>
  run(databaseListSchema, query);
export const parseReplaceUrl = (body: unknown) => run(replaceUrlSchema, body);
export const isDatabaseId = (value: string) =>
  z.uuid().safeParse(value).success;
