import type { NextRequest } from "next/server";
import { rateLimit } from "@/middlewares/rate-limit/middleware";
import { startTiming } from "@/middlewares/request-timing/middleware";

export const proxy = async (request: NextRequest) => {
  const timing = startTiming();
  const limit = await rateLimit(request, timing.startedAt);
  return limit.blocked ?? timing.next(request, limit.headers);
};

// Runs for all API routes only.
export const config = { matcher: "/api/:path*" };
