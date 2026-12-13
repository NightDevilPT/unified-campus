import type { SecurityConfig } from "./types";

// Rules for every API request, checked one by one in ./middleware.ts. Used only by this middleware.
// It only checks that a request is well formed and safe. The input rules of each API
// (fields, types, filters) live in that API's own lib/<feature>/validation.ts.
export const securityConfig: SecurityConfig = {
  requestIdHeader: "x-request-id",

  // The key must be unique per action (a UUID is ideal). The saved responses live in the
  // platform idempotency_keys table.
  idempotencyKey: {
    header: "idempotency-key",
    pattern: "^[A-Za-z0-9_-]{16,64}$",
  },

  // Limits for every API. To change one API, add a rule with its path (longest matching path
  // wins), for example a file upload that needs a bigger body and multipart:
  //   { path: "/api/platform/tenants", maxBodyBytes: 3_000_000, contentTypes: ["application/json", "multipart/form-data"] }
  // or an API that must never run twice (payments): { path: "/api/platform/payments", idempotency: "required" }
  defaults: {
    maxBodyBytes: 1_000_000, // 1 MB
    maxUrlLength: 2048,
    methodsWithBody: ["POST", "PUT", "PATCH"],
    contentTypes: ["application/json"],
    idempotency: "optional", // sent = must be valid; "required" = must be sent
  },

  rules: [
    // The institution form can carry the logo (up to 2 MB) and a payment its proof (up to 5 MB, see
    // utils/file.ts) as multipart. The id in the payment path stops a narrower rule from matching.
    {
      path: "/api/platform/tenants",
      maxBodyBytes: 6_000_000,
      contentTypes: ["application/json", "multipart/form-data"],
    },
  ],

  // Content-Security-Policy. Pages get a fresh nonce per request ({nonce}); only scripts and styles
  // that carry it run, which stops injected script (XSS). Pages must be rendered per request
  // (they read the cookie, so they are). APIs return JSON only, so they get the strictest policy.
  csp: {
    page: [
      "default-src 'self'",
      "script-src 'self' 'nonce-{nonce}' 'strict-dynamic'",
      "style-src 'self' 'nonce-{nonce}'",
      "style-src-attr 'unsafe-inline'", // inline style="" written by UI libraries (shadcn, radix)
      "img-src 'self' blob: data:",
      "font-src 'self'",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ],
    api: ["default-src 'none'", "frame-ancestors 'none'"],
  },

  origin: { checkWrites: true, allowedHosts: [] },

  // Attack-like text found in the URL (path + query) is only logged, never blocked: a pattern
  // filter is easy to bypass and blocks real text (O'Brien, "select a class"). Real protection is
  // the ORM, strict validators and output escaping. Add a pattern to a group, or a new group.
  suspicious: [
    {
      name: "sql",
      patterns: [
        {
          pattern: "('|%27)\\s*(or|and)\\s+\\d",
          about: "Quote then OR/AND then a number: ' OR 1=1 (login bypass).",
        },
        {
          pattern: "union\\s+select",
          about: "UNION SELECT: reads data from other tables.",
        },
        {
          pattern: ";\\s*(drop|delete|truncate|alter)\\s+",
          about: "A second statement that destroys data: ; DROP TABLE.",
        },
        {
          pattern: "(--|#|/\\*)\\s*$",
          about: "A SQL comment at the end that cuts off the rest of a query.",
        },
        {
          pattern: "\\b(sleep|pg_sleep|benchmark|waitfor\\s+delay)\\s*\\(",
          about: "Time-delay functions used in blind SQL injection.",
        },
      ],
    },
    {
      name: "xss",
      patterns: [
        { pattern: "<\\s*script", about: "A <script> tag." },
        {
          pattern: "javascript:",
          about: "A javascript: link that runs code when opened.",
        },
        {
          pattern: "\\bon(error|load|click|mouseover)\\s*=",
          about: "Inline event handler such as onerror=, which runs code.",
        },
        {
          pattern: "<\\s*(iframe|object|embed|svg)",
          about: "Tags that embed outside or active content.",
        },
      ],
    },
    {
      name: "path-traversal",
      patterns: [
        {
          pattern: "\\.\\.[/\\\\]",
          about:
            "../ or ..\\ : tries to leave the folder and read other files.",
        },
        {
          pattern: "%2e%2e(%2f|%5c)",
          about: "The same ../ written URL-encoded.",
        },
      ],
    },
    {
      name: "xml",
      patterns: [
        {
          pattern: "<!entity",
          about:
            "XML external entity (XXE): makes the server read files or call URLs.",
        },
        {
          pattern: "<!doctype[^>]*\\[",
          about: "A DOCTYPE with an inner definition, used to set up XXE.",
        },
      ],
    },
    {
      name: "command-injection",
      patterns: [
        {
          pattern: "[;|&`]\\s*(cat|ls|rm|curl|wget|bash|sh|nc)\\b",
          about: "A shell command chained after normal input.",
        },
        { pattern: "\\$\\(", about: "$( ) : shell command substitution." },
      ],
    },
    {
      name: "nosql",
      patterns: [
        {
          pattern: "\\$(ne|gt|lt|regex|where)\\b",
          about: "MongoDB-style operators ($ne, $where ...) sent as input.",
        },
      ],
    },
  ],
};
