import { NextResponse, type NextRequest } from "next/server";

// Request header carrying the start time (epoch ms). The response service reads it.
export const REQUEST_START_HEADER = "x-request-start";

// Marks when the request started. `next()` continues to the route and passes the start time
// (and any `requestHeaders`) along as request headers, so the response service can add timing
// to the response `meta`.
export const startTiming = () => {
  const startedAt = Date.now();
  return {
    startedAt,
    next: (request: NextRequest, responseHeaders: HeadersInit = {}, requestHeaders: Record<string, string> = {}) => {
      const forwarded = new Headers(request.headers);
      for (const [name, value] of Object.entries(requestHeaders)) forwarded.set(name, value);
      forwarded.set(REQUEST_START_HEADER, String(startedAt)); // overwrites any client value
      return NextResponse.next({ request: { headers: forwarded }, headers: responseHeaders });
    },
  };
};
