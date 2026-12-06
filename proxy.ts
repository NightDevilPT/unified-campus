import { NextResponse, type NextRequest } from "next/server";
import { guardPlatform } from "@/middlewares/platform-auth/middleware";
import { rateLimit } from "@/middlewares/rate-limit/middleware";
import {
  applySecurityHeaders,
  checkRequest,
  newRequestId,
  pagePolicy,
  REQUEST_ID_HEADER,
} from "@/middlewares/security-headers/middleware";
import { startTiming } from "@/middlewares/request-timing/middleware";

export const proxy = async (request: NextRequest) => {
  const timing = startTiming();
  const id = newRequestId();

  // Pages: the sign-in gate, the security headers and a per-request Content-Security-Policy.
  if (!request.nextUrl.pathname.startsWith("/api/")) {
    const { policy, requestHeaders } = pagePolicy(request.headers);
    const res = applySecurityHeaders((await guardPlatform(request)) ?? NextResponse.next({ request: { headers: requestHeaders } }), id);
    res.headers.set("Content-Security-Policy", policy);
    return res;
  }

  const rejected = await checkRequest(request, timing.startedAt);
  if (rejected) return applySecurityHeaders(rejected, id);

  const limit = await rateLimit(request, timing.startedAt);
  if (limit.blocked) return applySecurityHeaders(limit.blocked, id);

  const unauthorized = await guardPlatform(request, timing.startedAt);
  const res = unauthorized ?? timing.next(request, limit.headers, { [REQUEST_ID_HEADER]: id });
  return applySecurityHeaders(res, id);
};

// Runs for all API routes and the Super Admin pages.
export const config = { matcher: ["/api/:path*", "/platform/:path*"] };
