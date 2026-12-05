export const jwtConfig = {
  // Read when first used, so a build without JWT_SECRET still works.
  get secret(): string {
    const secret = process.env.JWT_SECRET;
    if (!secret) throw new Error("JWT_SECRET is not set");
    return secret;
  },
  accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? "15m",
  refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN ?? "7d",
  issuer: process.env.JWT_ISSUER ?? "unified-campus",
};
