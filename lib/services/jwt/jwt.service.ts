import jwt, { type SignOptions } from "jsonwebtoken";
import { config } from "@/config";
import type { TokenPayload, TokenType, VerifiedToken } from "./types";

const ALGORITHM = "HS256";

export class JwtService {
  // Creates ONE signed token. The type decides the expiry (accessExpiresIn or refreshExpiresIn).
  generate(payload: TokenPayload, type: TokenType = "access"): string {
    const expiresIn = type === "access" ? config.jwt.accessExpiresIn : config.jwt.refreshExpiresIn;
    return jwt.sign({ ...payload, type }, config.jwt.secret, {
      algorithm: ALGORITHM,
      expiresIn: expiresIn as SignOptions["expiresIn"],
      issuer: config.jwt.issuer,
      jwtid: crypto.randomUUID(), // unique id per token, lets you revoke a single token later
    });
  }

  // Returns the payload, or null when the token is invalid, tampered, expired or the wrong type.
  // The type check stops a refresh token being accepted as an access token (they share one secret).
  verify(token: string, type: TokenType = "access"): VerifiedToken | null {
    try {
      const decoded = jwt.verify(token, config.jwt.secret, {
        algorithms: [ALGORITHM],
        issuer: config.jwt.issuer,
      }) as VerifiedToken;
      return decoded.type === type ? decoded : null;
    } catch {
      return null;
    }
  }
}

export const jwtService = new JwtService();
