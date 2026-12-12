import type { RateLimitConfig } from "./types";

// Limits for every API request, used only by ./middleware.ts. Counted per client IP.
export const rateLimitConfig: RateLimitConfig = {
  global: { limit: 300, windowSec: 60 }, // one client, all APIs together
  default: { limit: 100, windowSec: 60 }, // any API with no rule below
  // Per-API limit; matches the path and everything under it, the longest match wins.
  // Example: { path: "/api/platform/auth", limit: 10, windowSec: 60 }
  rules: [
    { path: "/api/health", limit: 60, windowSec: 60 },
    { path: "/api/platform/auth/login", limit: 10, windowSec: 60 }, // password guessing
    { path: "/api/platform/auth/otp/request", limit: 5, windowSec: 60 }, // sends an email
    { path: "/api/platform/auth/otp/verify", limit: 10, windowSec: 60 },
    { path: "/api/platform/auth/forgot-password", limit: 5, windowSec: 60 }, // sends an email
    { path: "/api/platform/auth/reset-password", limit: 10, windowSec: 60 },
    { path: "/api/platform/tenants/test-connection", limit: 10, windowSec: 60 }, // opens a database connection
    { path: "/api/platform/tenants/slug-check", limit: 60, windowSec: 60 },
  ],
};
