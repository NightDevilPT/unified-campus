import type { NextRequest } from "next/server";
import { response } from "@/lib/services/response/response.service";
import { rateLimitConfig } from "./config";
import { rateLimitService } from "@/lib/services/rate-limit/rate-limit.service";
import type { RateLimitOutcome } from "./types";

const { global: GLOBAL, default: DEFAULT, rules: RULES } = rateLimitConfig;

// Longest matching path wins.
const findRule = (pathname: string) =>
  RULES.filter((r) => pathname === r.path || pathname.startsWith(`${r.path}/`)).sort(
    (a, b) => b.path.length - a.path.length,
  )[0];

// Only trust headers the hosting proxy sets. The first x-forwarded-for entry is client-supplied
// (spoofable), so we take the last one, which the nearest proxy appended.
const clientIp = (req: NextRequest) => {
  const ip =
    req.headers.get("x-vercel-forwarded-for") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",").pop();
  return ip?.trim().slice(0, 64).replace(/[^\w.:]/g, "") || "unknown";
};

// Checks the route limit and the global limit. `blocked` is a 429 response if either is exceeded.
export const rateLimit = async (req: NextRequest, startedAt: number): Promise<RateLimitOutcome> => {
  const rule = findRule(req.nextUrl.pathname);
  const route = rule ?? DEFAULT;
  const ip = clientIp(req);

  const [byRoute, global] = await Promise.all([
    rateLimitService.check(`route:${rule?.path ?? "default"}:${ip}`, route.limit, route.windowSec),
    rateLimitService.check(`global:${ip}`, GLOBAL.limit, GLOBAL.windowSec),
  ]);

  const blocked = [byRoute, global].find((r) => !r.allowed);
  const shown = blocked ?? byRoute; // headers describe the route limit
  const headers = {
    "X-RateLimit-Limit": String(shown.limit),
    "X-RateLimit-Remaining": String(shown.remaining),
    "X-RateLimit-Reset": String(shown.retryAfterSec),
  };

  if (blocked) {
    const retry = { ...headers, "Retry-After": String(blocked.retryAfterSec) };
    return { blocked: await response.error("TOO_MANY_REQUESTS", { headers: retry, startedAt }), headers };
  }
  return { blocked: null, headers };
};
