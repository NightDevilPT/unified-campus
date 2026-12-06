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

  // Super Admin sign-in. Token lifetimes are the two values above; the session cookie lasts as long as the refresh token.
  platform: {
    cookieName: "uc_platform_session", // holds the access token only
    secureCookie: process.env.NODE_ENV === "production", // the Secure flag needs https
    maxFailedAttempts: 5, // wrong passwords in a row before the account is locked
    lockMinutes: 15,
    otpMinutes: 10, // how long an emailed sign-in code works
    otpMaxAttempts: 5, // wrong codes before the code is thrown away
    resendSeconds: 60, // one code or reset mail per user per this time
    resetMinutes: 30, // how long a password reset link works
    loginPath: "/platform/auth/login",
    homePath: "/platform",
    resetPasswordPath: "/platform/auth/reset-password",
  },
};
