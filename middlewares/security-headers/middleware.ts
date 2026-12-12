import type { NextRequest, NextResponse } from "next/server";
import { config } from "@/config";
import { logger } from "@/lib/services/logger/logger.service";
import { response } from "@/lib/services/response/response.service";
import { securityConfig } from "./config";

const log = logger.child("security");
const {
  requestIdHeader,
  defaults,
  rules,
  suspicious,
  idempotencyKey,
  origin,
  csp,
} = securityConfig;

export const REQUEST_ID_HEADER = requestIdHeader;
const idempotencyPattern = new RegExp(idempotencyKey.pattern);
const patterns = suspicious.map((s) => ({
  name: s.name,
  regexes: s.patterns.map((p) => new RegExp(p.pattern, "i")),
}));

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

// True when the Origin header (if any) names this site or an allowed host. No Origin = not a browser form/fetch.
const isSameSite = (req: NextRequest): boolean => {
  const sent = req.headers.get("origin");
  if (!sent) return true;
  try {
    const host = new URL(sent).host;
    return (
      host ===
        (req.headers.get("x-forwarded-host") ?? req.headers.get("host")) ||
      origin.allowedHosts.includes(host)
    );
  } catch {
    return false;
  }
};

// Safe defaults for API responses (the proxy covers /api/*). HSTS is left to the host or CDN.
const HEADERS = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Content-Security-Policy": csp.api.join("; "), // pages replace it with their own, see pagePolicy
} as const;

// Always a fresh id: a value sent by the client is ignored, so it cannot be forged.
export const newRequestId = () => crypto.randomUUID();

// A fresh nonce and the page policy built from it. Next.js reads the nonce from the request's
// Content-Security-Policy header and puts it on its own scripts and styles, so set it on both the
// forwarded request (requestHeaders) and the response.
export const pagePolicy = (incoming: Headers) => {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === "development";
  let policy = csp.page.join("; ").replaceAll("{nonce}", nonce);
  // Pictures served from the storage (institution logos) come as signed links to the bucket's address.
  policy = policy.replace(
    "img-src 'self' blob: data:",
    `img-src 'self' blob: data: ${config.storage.imageSources.join(" ")}`.trimEnd(),
  );
  if (dev) {
    // The Next.js and React dev tools need eval and add <style> tags with no nonce. A nonce
    // cancels 'unsafe-inline' in the same directive, so the dev style rule has none. Not used in production.
    policy = policy
      .replace("'strict-dynamic'", "'strict-dynamic' 'unsafe-eval'")
      .replace(
        `style-src 'self' 'nonce-${nonce}'`,
        "style-src 'self' 'unsafe-inline'",
      );
  }
  const requestHeaders = new Headers(incoming);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", policy);
  return { policy, requestHeaders };
};

// Adds the security headers and the request id to a response.
export const applySecurityHeaders = <R extends NextResponse | Response>(
  res: R,
  requestId: string,
): R => {
  for (const [name, value] of Object.entries(HEADERS))
    res.headers.set(name, value);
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
const logSuspicious = (
  req: NextRequest,
  text: string,
  where: "url" | "body",
) => {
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
export const checkRequest = async (
  req: NextRequest,
  startedAt: number,
): Promise<Response | null> => {
  const url = req.nextUrl;
  const raw = url.pathname + url.search;
  const limits = limitsFor(url.pathname);

  if (url.href.length > limits.maxUrlLength || /%00|\0/.test(raw)) {
    return response.error("BAD_REQUEST", {
      message: "The request address is not valid.",
      startedAt,
    });
  }

  logSuspicious(req, raw, "url");

  if (origin.checkWrites && !SAFE_METHODS.has(req.method) && !isSameSite(req)) {
    log.warn("cross-site write refused", {
      requestId: req.headers.get(requestIdHeader),
      path: url.pathname,
    });
    return response.error("FORBIDDEN", {
      message: "Cross-site requests are not allowed.",
      startedAt,
    });
  }

  const hasBodyMethod = limits.methodsWithBody.includes(req.method);
  if (hasBodyMethod) {
    const length = Number(req.headers.get("content-length") ?? 0);
    if (length > limits.maxBodyBytes)
      return response.error("PAYLOAD_TOO_LARGE", { startedAt });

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
        return response.error("BAD_REQUEST", {
          message: "The request body must be valid JSON.",
          startedAt,
        });
      }
      logSuspicious(req, text, "body");
    }

    // Idempotency-Key: the saved-response replay itself happens later, in the route.
    if (limits.idempotency !== "off") {
      const key = req.headers.get(idempotencyKey.header);
      if (key === null && limits.idempotency === "required") {
        return response.error("BAD_REQUEST", {
          message: "The Idempotency-Key header is required.",
          startedAt,
        });
      }
      if (key !== null && !idempotencyPattern.test(key)) {
        return response.error("BAD_REQUEST", {
          message:
            "The Idempotency-Key header must be 16 to 64 letters, digits, dashes or underscores.",
          startedAt,
        });
      }
    }
  }

  return null;
};
