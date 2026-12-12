import type { ERRORS, SUCCESS } from "./response.service";

export type SuccessCode = keyof typeof SUCCESS;
export type ErrorCode = keyof typeof ERRORS;
export type SuccessStatus = (typeof SUCCESS)[SuccessCode]["status"]; // 200 | 201
export type ErrorStatus = (typeof ERRORS)[ErrorCode]["status"]; // 400 | 401 | ...

// One failed field, used by VALIDATION_ERROR so forms can show errors under each input.
export type FieldError = { field: string; message: string };

export type ApiError = {
  code: ErrorCode; // stable value the frontend switches on
  details?: FieldError[];
  debug?: { scope: string; name: string; message: string }; // development only, on a 500
};

export type Pagination = {
  current: number; // current page, starts at 1
  pageSize: number;
  total: number; // total items
  totalPage: number;
  hasNext: boolean;
  hasPrevious: boolean;
};

// T is ONE item type. data is a single T or a list of T.
// Request timing. Present when the request went through the proxy.
export type ApiMeta = {
  startTime: string; // ISO time the request started (set by the proxy)
  endTime: string; // ISO time the response was built
  durationMs: number; // endTime - startTime, in milliseconds
  requestId?: string; // id of this request (set by the proxy); quote it when reporting a problem
};

export type ApiSuccess<T> = {
  success: true;
  statusCode: SuccessStatus; // same as the HTTP status
  message: string; // safe to show to the user
  data: T | T[];
  error: null;
  pagination: Pagination | null; // set only for list responses
  meta?: ApiMeta;
};

export type ApiFailure = {
  success: false;
  statusCode: ErrorStatus;
  message: string;
  data: null;
  error: ApiError;
  pagination: null;
  meta?: ApiMeta;
};

// Every API returns this. Check `success` to narrow it. Use `import type` on the frontend.
export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

// Paginated list response.
export type ApiListResponse<T> = ApiSuccess<T> & { data: T[]; pagination: Pagination };

export type ResponseOptions = {
  message?: string;
  headers?: HeadersInit;
  startedAt?: number; // epoch ms; only for code that runs before the route (e.g. the proxy)
};

export type ErrorResponseOptions = ResponseOptions & { details?: FieldError[]; debug?: ApiError["debug"] };

// Input for list(): the page asked for and the total number of items in the database.
export type PageInput = { page: number; pageSize: number; total: number };
