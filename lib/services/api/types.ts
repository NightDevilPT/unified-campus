export type ApiParams = Record<
  string,
  string | number | boolean | null | undefined
>;

// Options of one call. `body` is sent as JSON; `params` becomes the query string (empty values are left out).
export type ApiRequestOptions = {
  params?: ApiParams;
  headers?: Record<string, string>;
  signal?: AbortSignal; // cancel from outside (for example when a component unmounts)
  timeoutMs?: number; // default 15 seconds
  idempotent?: boolean; // writes only: sends a fresh Idempotency-Key so a retry or double click runs once
  skipRefresh?: boolean; // do not renew the session and repeat the call after SESSION_EXPIRED
};

// Set once, by the context that owns the sign-in (for example the platform auth context).
export type ApiConfig = {
  refreshPath?: string; // POST here when a call answers SESSION_EXPIRED; the call is repeated once if the renewal works
  onUnauthorized?: () => void; // the renewal failed: send the user to the login page
};
