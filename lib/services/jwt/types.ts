// What goes inside a token. `sub` is the user id. Add your own claims (role, tenantId, ...).
export type TokenPayload = { sub: string } & Record<string, unknown>;

export type TokenType = "access" | "refresh";

// What you get back from verify(): your payload plus the standard claims.
export type VerifiedToken = TokenPayload & { type: TokenType; iat: number; exp: number; iss: string; jti: string };
