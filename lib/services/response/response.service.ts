import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { config } from "@/config";
import { logger } from "@/lib/services/logger/logger.service";
import { securityConfig } from "@/middlewares/security-headers/config";
import { REQUEST_START_HEADER } from "@/middlewares/request-timing/middleware";
import type {
  ApiFailure,
  ApiListResponse,
  ApiMeta,
  ApiSuccess,
  ErrorCode,
  ErrorResponseOptions,
  PageInput,
  Pagination,
  ResponseOptions,
  SuccessCode,
} from "./types";

const log = logger.child("response");

// Single source of truth: each code has its HTTP status and default message.
// The code and status types in types.ts are derived from these tables.
export const SUCCESS = {
  OK: { status: 200, message: "Request completed successfully." },
  CREATED: { status: 201, message: "Resource created successfully." },
} as const;

export const ERRORS = {
  BAD_REQUEST: { status: 400, message: "The request is invalid. Please check your input and try again." },
  UNAUTHORIZED: { status: 401, message: "You need to sign in to continue." },
  SESSION_EXPIRED: { status: 401, message: "Your session has expired. Please refresh it." }, // the browser renews the session and repeats the call
  FORBIDDEN: { status: 403, message: "You do not have permission to perform this action." },
  NOT_FOUND: { status: 404, message: "The requested resource was not found." },
  PAYLOAD_TOO_LARGE: { status: 413, message: "The request is too large." },
  UNSUPPORTED_MEDIA_TYPE: { status: 415, message: "Send the request as JSON (Content-Type: application/json)." },
  CONFLICT: { status: 409, message: "This resource already exists or conflicts with existing data." },
  VALIDATION_ERROR: { status: 422, message: "Some fields are invalid. Please correct them and try again." },
  TOO_MANY_REQUESTS: { status: 429, message: "Too many requests. Please wait a moment and try again." },
  INTERNAL_ERROR: { status: 500, message: "Something went wrong on our side. Please try again later." },
} as const;

const TABLE = { ...SUCCESS, ...ERRORS };

export class ResponseService {
  // data can be one object or an array of objects.
  async ok<T>(data: T | T[], options?: ResponseOptions) {
    return this.success("OK", data, null, options);
  }

  async created<T>(data: T | T[], options?: ResponseOptions) {
    return this.success("CREATED", data, null, options);
  }

  // Paginated list. The pagination block is calculated from page, pageSize and total.
  async list<T>(items: T[], page: PageInput, options?: ResponseOptions) {
    const body: ApiListResponse<T> = {
      success: true,
      ...this.meta("OK", options),
      data: items,
      error: null,
      pagination: this.paginate(page),
    };
    return this.send(body, options);
  }

  async error(code: ErrorCode, options: ErrorResponseOptions = {}) {
    // A 500 never exposes a custom message or details (only `debug`, which `unexpected` sets in development).
    const expose = code !== "INTERNAL_ERROR";
    const body: ApiFailure = {
      success: false,
      ...this.meta(code, expose ? options : undefined),
      data: null,
      error: {
        code,
        ...(expose && options.details !== undefined && { details: options.details }),
        ...(!expose && options.debug && { debug: options.debug }), // only set in development
      },
      pagination: null,
    };
    return this.send(body, options);
  }

  // For a `catch` block: logs the real error on the server (with the request id) and answers
  // with the standard 500. The client never sees the error (in development the 500 also has `error.debug`). `scope` names where it happened.
  //   try { ... } catch (err) { return response.unexpected(err, "tenants.create"); }
  async unexpected(err: unknown, scope: string) {
    log.error(`unexpected error in ${scope}`, {
      requestId: await this.readRequestId(),
      error: err instanceof Error ? err.message : err,
      stack: err instanceof Error ? err.stack : undefined,
    });
    const debug = config.logger.exposeErrors && err instanceof Error ? { scope, name: err.name, message: err.message } : undefined;
    return this.error("INTERNAL_ERROR", { debug });
  }

  // Sends a response saved earlier by the idempotency service. Timing is fresh; the body is the original.
  async replay(body: ApiSuccess<unknown> | ApiFailure) {
    return this.send(body, { headers: { "Idempotent-Replayed": "true" } });
  }

  private async success<T>(code: SuccessCode, data: T | T[], pagination: Pagination | null, options?: ResponseOptions) {
    const body: ApiSuccess<T> = {
      success: true,
      ...this.meta(code, options),
      data,
      error: null,
      pagination,
    };
    return this.send(body, options);
  }

  // Keeps the exact status literal for the code (e.g. "OK" -> 200), so bodies stay strictly typed.
  private meta<C extends SuccessCode | ErrorCode>(
    code: C,
    options?: ResponseOptions,
  ): { statusCode: (typeof TABLE)[C]["status"]; message: string } {
    const entry = TABLE[code];
    return { statusCode: entry.status, message: options?.message ?? entry.message };
  }

  // Bad input is corrected (page >= 1, pageSize >= 1, total >= 0) so the maths never breaks.
  private paginate({ page, pageSize, total }: PageInput): Pagination {
    const size = Math.max(1, Math.floor(pageSize) || 1);
    const current = Math.max(1, Math.floor(page) || 1);
    const count = Math.max(0, Math.floor(total) || 0);
    const totalPage = Math.max(1, Math.ceil(count / size));
    return {
      current,
      pageSize: size,
      total: count,
      totalPage,
      hasNext: current < totalPage,
      hasPrevious: current > 1,
    };
  }

  // API responses are not cached by browsers or proxies unless the caller sets Cache-Control.
  // When the request start time is known, timing is added as `meta`.
  private async send<B extends ApiSuccess<unknown> | ApiFailure>(body: B, options?: ResponseOptions) {
    const finalHeaders = new Headers(options?.headers);
    if (!finalHeaders.has("Cache-Control")) finalHeaders.set("Cache-Control", "no-store");
    const meta = await this.timing(options?.startedAt);
    return NextResponse.json(meta ? { ...body, meta } : body, { status: body.statusCode, headers: finalHeaders });
  }

  private async timing(startedAt?: number): Promise<ApiMeta | undefined> {
    const start = startedAt ?? (await this.readStart());
    if (!start) return undefined;
    const end = Date.now();
    const requestId = await this.readRequestId();
    return {
      startTime: new Date(start).toISOString(),
      endTime: new Date(end).toISOString(),
      durationMs: end - start,
      ...(requestId && { requestId }),
    };
  }

  private async readRequestId(): Promise<string | undefined> {
    try {
      return (await headers()).get(securityConfig.requestIdHeader) ?? undefined;
    } catch {
      return undefined;
    }
  }

  // Start time set by the proxy. Not available outside a request (e.g. in scripts).
  private async readStart(): Promise<number | undefined> {
    try {
      const value = Number((await headers()).get(REQUEST_START_HEADER));
      return Number.isFinite(value) && value > 0 ? value : undefined;
    } catch {
      return undefined;
    }
  }
}

export const response = new ResponseService();
