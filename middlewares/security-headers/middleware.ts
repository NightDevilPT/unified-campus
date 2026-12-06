import type { NextRequest, NextResponse } from "next/server";
import { logger } from "@/lib/services/logger/logger.service";
import { response } from "@/lib/services/response/response.service";
import { securityConfig } from "./config";

const log = logger.child("security");
const { requestIdHeader, defaults, rules, suspicious, idempotencyKey } = securityConfig;

export const REQUEST_ID_HEADER = requestIdHeader;
const idempotencyPattern = new RegExp(idempotencyKey.pattern);
const patterns = suspicious.map((s) => ({
  name: s.name,
  regexes: s.patterns.map((p) => new RegExp(p.pattern, "i")),
}));

// Safe defaults for API responses (the proxy covers /api/*). HSTS is left to the host or CDN.
const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Resource-Policy": "same-origin",
} as const;

// Always a fresh id: a value sent by the client is ignored, so it cannot be forged.
export const newRequestId = () => crypto.randomUUID();

// Adds the security headers and the request id to a response.
export const applySecurityHeaders = <R extends NextResponse | Response>(res: R, requestId: string): R => {
  for (const [name, value] of Object.entries(HEADERS)) res.headers.set(name, value);
  res.headers.set(requestIdHeader, requestId);
  return res;
};

// The limits for one path: the defaults, overridden by the longest matching rule.
const limitsFor = (pathname: string) => {
  const rule = rules
    .filter((r) => pathname === r.path || pathname.startsWith(`${r.path}/`))
    .sort((a, b) => b.path.length - a.path.length)[0];
  return { ...defaults, ...rule };
};

// Next writes a space in the query as "+", so turn it back into a space before matching.
const safeDecode = (value: string) => {
  try {
    return decodeURIComponent(value.replace(/\+/g, " "));
  } catch {
    return value;
  }
};

// Looks for attack-like text and logs it. Never blocks (see `suspicious` in ./config.ts).
const logSuspicious = (req: NextRequest, text: string, where: "url" | "body") => {
  const decoded = safeDecode(text);
  const hit = patterns.find((p) => p.regexes.some((r) => r.test(decoded)));
  if (!hit) return;
  log.warn("suspicious request", {
    rule: hit.name,
    where,
    requestId: req.headers.get(requestIdHeader),
    method: req.method,
    path: req.nextUrl.pathname,
  });
};

// Checks that one request is well formed and safe, using the rules in ./config.ts: limits,
// content type, Idempotency-Key, a valid JSON body, and attack-like text in the URL and body.
// What each API accepts (fields, types, filters) is checked by that API, not here.
// Returns an error response to send, or null when the request may continue.
export const checkRequest = async (req: NextRequest, startedAt: number): Promise<Response | null> => {
  const url = req.nextUrl;
  const raw = url.pathname + url.search;
  const limits = limitsFor(url.pathname);

  if (url.href.length > limits.maxUrlLength || /%00|\0/.test(raw)) {
    return response.error("BAD_REQUEST", { message: "The request address is not valid.", startedAt });
  }

  logSuspicious(req, raw, "url");

  const hasBodyMethod = limits.methodsWithBody.includes(req.method);
  if (hasBodyMethod) {
    const length = Number(req.headers.get("content-length") ?? 0);
    if (length > limits.maxBodyBytes) return response.error("PAYLOAD_TOO_LARGE", { startedAt });

    const hasBody = length > 0 || req.headers.has("transfer-encoding");
    const type = req.headers.get("content-type")?.toLowerCase() ?? "";
    if (hasBody && !limits.contentTypes.some((t) => type.startsWith(t))) {
      return response.error("UNSUPPORTED_MEDIA_TYPE", { startedAt });
    }

    // A JSON body must parse; the text is scanned too. A clone is read, so the route can read it again.
    if (hasBody && type.startsWith("application/json")) {
      const text = await req.clone().text();
      try {
        JSON.parse(text);
      } catch {
        return response.error("BAD_REQUEST", { message: "The request body must be valid JSON.", startedAt });
      }
      logSuspicious(req, text, "body");
    }

    // Idempotency-Key: the saved-response replay itself happens later, in the route.
    if (limits.idempotency !== "off") {
      const key = req.headers.get(idempotencyKey.header);
      if (key === null && limits.idempotency === "required") {
        return response.error("BAD_REQUEST", { message: "The Idempotency-Key header is required.", startedAt });
      }
      if (key !== null && !idempotencyPattern.test(key)) {
        return response.error("BAD_REQUEST", {
          message: "The Idempotency-Key header must be 16 to 64 letters, digits, dashes or underscores.",
          startedAt,
        });
      }
    }
  }

  return null;
};
