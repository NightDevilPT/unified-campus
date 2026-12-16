// Types of the database configuration feature. `import type` from the browser too. Never carries the URL.
import type { TenantStatus } from "@/lib/tenants/types";

export type DbHealth = "unknown" | "connected" | "unreachable";

export type DatabaseListItem = {
  tenantId: string;
  name: string;
  slug: string;
  status: TenantStatus;
  host: string | null;
  health: DbHealth;
  dbBytes: number | null; // null: never measured
  filesBytes: number | null;
  measuredAt: string | null; // ISO time of the latest measurement
  migrationVersion: string | null; // null until the institution's own tables exist
};

export type DatabaseSummary = {
  institutions: number;
  connected: number;
  unreachable: number;
  unknown: number; // never checked yet
};

export type UsageSnapshot = {
  measuredAt: string;
  dbBytes: number;
  filesBytes: number;
};

export type DatabaseDetail = {
  tenantId: string;
  name: string;
  slug: string;
  status: TenantStatus;
  host: string | null;
  mode: "shared" | "url" | "isolated";
  health: DbHealth;
  lastCheckedAt: string | null;
  lastError: string | null;
  urlReplacedAt: string | null;
  migrationVersion: string | null;
  latest: UsageSnapshot | null;
  history: UsageSnapshot[]; // newest first, the last few
};

// Measuring one institution: its connection is checked and, when it works, a size row is saved.
export type MeasureResult = {
  tenantId: string;
  health: DbHealth;
  error: string | null;
};

// "Measure all sizes": how many institutions were checked and how many answered.
export type MeasureAllResult = {
  checked: number;
  connected: number;
  failed: number;
};
