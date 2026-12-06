// Limits checked on one API request. A rule in `rules` overrides these for its path.
export type SecurityLimits = {
  maxBodyBytes: number;
  maxUrlLength: number;
  methodsWithBody: string[]; // methods that carry a body, e.g. POST
  contentTypes: string[]; // accepted Content-Type values (start of the header) for those methods
  idempotency: "required" | "optional" | "off"; // Idempotency-Key header on those methods
};

// Per-API override. `path` matches the exact path or anything below it; the longest match wins.
export type SecurityRule = { path: string } & Partial<SecurityLimits>;

// One attack type with its patterns. A request matching any pattern is written to the log. It is never blocked.
// Each pattern is a regular expression source (case ignored) and says what it catches.
export type SuspiciousPattern = {
  name: string;
  patterns: { pattern: string; about: string }[];
};

export type SecurityConfig = {
  requestIdHeader: string; // header that carries the id of one request
  idempotencyKey: { header: string; pattern: string }; // what a valid Idempotency-Key looks like
  defaults: SecurityLimits;
  rules: SecurityRule[];
  suspicious: SuspiciousPattern[];
  // A browser always sends Origin on a write. If it names another site, the request is refused
  // (protects cookie sign-in from other websites). Requests with no Origin (curl, servers) pass.
  csp: { page: string[]; api: string[] }; // Content-Security-Policy directives; "{nonce}" is replaced per request
  origin: { checkWrites: boolean; allowedHosts: string[] }; // allowedHosts: extra hosts such as "admin.example.com"
};
