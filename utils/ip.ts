import { config } from "@/config";

// The client address of a request. Headers are believed only when TRUST_PROXY=true (see
// config/network.config.ts); otherwise a caller could send any address and dodge the rate limit.
// With a trusted proxy the first x-forwarded-for entry is still client-supplied, so we take the
// last one, which the nearest proxy appended. Returns "unknown" when there is none.
export const clientIp = (headers: Headers): string => {
  if (!config.network.trustProxy) return "unknown";
  const ip =
    headers.get("x-vercel-forwarded-for") ??
    headers.get("x-real-ip") ??
    headers.get("x-forwarded-for")?.split(",").pop();
  return (
    ip
      ?.trim()
      .slice(0, 64)
      .replace(/[^\w.:]/g, "") || "unknown"
  );
};
