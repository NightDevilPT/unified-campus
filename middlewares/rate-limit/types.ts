import type { NextResponse } from "next/server";

export type RateLimitWindow = {
  limit: number; // max requests per window
  windowSec: number; // window length in seconds
};

export type RateLimitRule = RateLimitWindow & {
  path: string; // matches this path and everything under it
};

export type RateLimitConfig = {
  global: RateLimitWindow; // ceiling for ONE client across ALL APIs
  default: RateLimitWindow; // used by every API with no rule below
  rules: RateLimitRule[]; // per-API limits, the longest matching path wins
};

export type RateLimitOutcome = {
  blocked: NextResponse | null; // 429 response when the client is over the limit
  headers: Record<string, string>; // X-RateLimit-* headers to add to the response
};
