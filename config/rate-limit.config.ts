import type { RateLimitConfig } from "@/middlewares/rate-limit/types";

export const rateLimitConfig: RateLimitConfig = {
  global: { limit: 300, windowSec: 60 },
  default: { limit: 100, windowSec: 60 },
  rules: [{ path: "/api/health", limit: 60, windowSec: 60 }],
};
