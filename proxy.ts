import type { NextRequest } from "next/server";
import { rateLimit } from "@/middlewares/rate-limit/middleware";
import {
  applySecurityHeaders,
  checkRequest,
  newRequestId,
  REQUEST_ID_HEADER,
} from "@/middlewares/security-headers/middleware";
import { startTiming } from "@/middlewares/request-timing/middleware";

export const proxy = async (request: NextRequest) => {
  const timing = startTiming();
  const id = newRequestId();

  const rejected = await checkRequest(request, timing.startedAt);
  if (rejected) return applySecurityHeaders(rejected, id);

  const limit = await rateLimit(request, timing.startedAt);
  const res = limit.blocked ?? timing.next(request, limit.headers, { [REQUEST_ID_HEADER]: id });
  return applySecurityHeaders(res, id);
};

// Runs for all API routes only.
export const config = { matcher: "/api/:path*" };
