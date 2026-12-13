import type {
  ApiFailure,
  ApiListResponse,
  ApiResponse,
  ErrorCode,
} from "@/lib/services/response/types";
import type { ApiConfig, ApiParams, ApiRequestOptions } from "./types";

const DEFAULT_TIMEOUT_MS = 15_000;
const WRITE_METHODS = ["POST", "PUT", "PATCH", "DELETE"];

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

// The one way the browser talks to our APIs, from a context, a component or a page.
// Every call returns the standard response (`{ success, statusCode, message, data, error, ... }`)
// and never throws: a network error or a timeout comes back as a failure of the same shape, so the
// caller only checks `res.success`. The session cookie (HttpOnly) travels with every request by
// itself; this client never reads or stores a token.
// Browser only (relative urls, one shared instance): never import it in a route or in `lib/` logic.
//
//   const res = await api.post<UserView>("/api/platform/auth/login", { email, password });
//   if (!res.success) return setErrors(res.error.details);   // field errors for the form
//   setUser(res.data as UserView);
//
//   const page = await api.list<Tenant>("/api/platform/tenants", { params: { page: 2 } });
//   await api.post("/api/platform/tenants", body, { idempotent: true }); // safe to retry
export class ApiService {
  private config: ApiConfig = {};
  private renewing: Promise<boolean> | null = null; // one renewal at a time, shared by parallel calls

  // Called once by the auth context. Calling it again replaces the earlier settings.
  configure(config: ApiConfig) {
    this.config = config;
  }

  get<T>(path: string, options?: ApiRequestOptions) {
    return this.request<T>("GET", path, undefined, options);
  }
  // A paginated list: `data` is an array and `pagination` is set.
  async list<T>(
    path: string,
    options?: ApiRequestOptions,
  ): Promise<ApiListResponse<T> | ApiFailure> {
    return (await this.request<T>("GET", path, undefined, options)) as
      ApiListResponse<T> | ApiFailure;
  }
  post<T>(path: string, body?: unknown, options?: ApiRequestOptions) {
    return this.request<T>("POST", path, body, options);
  }
  put<T>(path: string, body?: unknown, options?: ApiRequestOptions) {
    return this.request<T>("PUT", path, body, options);
  }
  patch<T>(path: string, body?: unknown, options?: ApiRequestOptions) {
    return this.request<T>("PATCH", path, body, options);
  }
  delete<T>(path: string, options?: ApiRequestOptions) {
    return this.request<T>("DELETE", path, undefined, options);
  }

  private async request<T>(
    method: Method,
    path: string,
    body?: unknown,
    options: ApiRequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const res = await this.send<T>(method, path, body, options);

    // The access token ran out (SESSION_EXPIRED), or it was replaced a moment ago by a call that renewed
    // the session first (a page that loads sends several calls at once, so the others still carry the
    // old token: UNAUTHORIZED). Either way: renew the session once and repeat the call. Only when the
    // renewal fails is the user signed out. A wrong password on a sign-in call stays the caller's to show.
    const { refreshPath, onUnauthorized } = this.config;
    if (
      res.success ||
      options.skipRefresh ||
      !refreshPath ||
      path.startsWith(refreshPath)
    )
      return res;
    const code = res.error.code;
    const signedIn = !path.includes("/auth/") || path.endsWith("/me"); // not a sign-in call
    if (code !== "SESSION_EXPIRED" && !(code === "UNAUTHORIZED" && signedIn))
      return res;

    // The repeated call, when it no longer fails because of the session (success or any other answer).
    const repeat = async () => {
      const again = await this.send<T>(method, path, body, options);
      const stillOut =
        !again.success &&
        (again.error.code === "UNAUTHORIZED" ||
          again.error.code === "SESSION_EXPIRED");
      return stillOut ? null : again;
    };
    // A renewal may be running or just done: the cookie is already new, so the call only needs repeating.
    if (this.renewing) {
      await this.renewing;
      const again = await repeat();
      if (again) return again;
    } else if (code === "UNAUTHORIZED") {
      const again = await repeat();
      if (again) return again;
    }
    if (await this.renew(refreshPath)) {
      const again = await repeat();
      if (again) return again;
    }
    onUnauthorized?.();
    return res;
  }

  private renew(refreshPath: string): Promise<boolean> {
    this.renewing ??= this.send("POST", refreshPath, undefined, {
      skipRefresh: true,
    })
      .then((res) => res.success)
      .finally(() => {
        this.renewing = null;
      });
    return this.renewing;
  }

  private async send<T>(
    method: Method,
    path: string,
    body: unknown,
    options: ApiRequestOptions,
  ): Promise<ApiResponse<T>> {
    if (typeof window === "undefined")
      return this.failure(
        "INTERNAL_ERROR",
        "The api client works in the browser only.",
      );
    // Only our own paths: a full url would send the request body to another site.
    if (!path.startsWith("/") || path.startsWith("//"))
      return this.failure(
        "BAD_REQUEST",
        "Use a path that starts with a single /.",
      );

    const {
      params,
      headers,
      signal,
      timeoutMs = DEFAULT_TIMEOUT_MS,
      idempotent,
    } = options;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, timeoutMs);
    const cancel = () => controller.abort();
    if (signal?.aborted) cancel();
    signal?.addEventListener("abort", cancel, { once: true });

    try {
      const res = await fetch(this.url(path, params), {
        method,
        credentials: "same-origin",
        cache: "no-store",
        signal: controller.signal,
        headers: {
          Accept: "application/json",
          // A FormData body (a form with a file) gets its Content-Type, with the boundary, from the browser.
          ...(body !== undefined && !(body instanceof FormData)
            ? { "Content-Type": "application/json" }
            : {}),
          ...(idempotent && WRITE_METHODS.includes(method)
            ? { "Idempotency-Key": crypto.randomUUID() }
            : {}),
          ...headers,
        },
        body:
          body === undefined
            ? undefined
            : body instanceof FormData
              ? body
              : JSON.stringify(body),
      });
      const json = (await res
        .json()
        .catch(() => null)) as ApiResponse<T> | null;
      // A body that is not our format (a proxy error page, for example) still becomes a normal failure.
      return json && typeof json.success === "boolean"
        ? json
        : this.failure(
            "INTERNAL_ERROR",
            "Unexpected response from the server.",
            res.status,
          );
    } catch {
      if (signal?.aborted)
        return this.failure("BAD_REQUEST", "The request was cancelled.");
      return this.failure(
        "INTERNAL_ERROR",
        timedOut
          ? "The server took too long to answer. Please try again."
          : "Network error. Check your connection and try again.",
      );
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", cancel);
    }
  }

  private url(path: string, params?: ApiParams): string {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params ?? {})) {
      if (value !== undefined && value !== null && value !== "")
        query.set(key, String(value));
    }
    const text = query.toString();
    return text ? `${path}${path.includes("?") ? "&" : "?"}${text}` : path;
  }

  private failure(
    code: ErrorCode,
    message: string,
    status?: number,
  ): ApiFailure {
    return {
      success: false,
      statusCode: (status && status >= 400
        ? status
        : code === "BAD_REQUEST"
          ? 400
          : 500) as ApiFailure["statusCode"],
      message,
      data: null,
      error: { code },
      pagination: null,
    };
  }
}

export const api = new ApiService();
