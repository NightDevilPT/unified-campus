// Shared with the browser (import type only): what GET /api/platform/permission-catalog returns.
export type PermissionLevel = "viewer" | "editor" | "manager" | "full_control";

export type CatalogLevel = { code: PermissionLevel; name: string };
export type CatalogAction = { code: string; name: string };

export type CatalogModule = {
  code: string;
  name: string;
  levels: Record<PermissionLevel, CatalogAction[]>; // each action sits under the lowest level that allows it
};

export type PermissionCatalog = {
  levels: CatalogLevel[]; // in order, lowest first
  modules: CatalogModule[]; // only modules that have actions
};
