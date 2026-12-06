// Which requests the Super Admin guard looks at. Anything not matched here is not touched by it.
export const platformAuthConfig = {
  // The guard covers each path and everything under it. Add a path to protect more of the app.
  protectedPaths: ["/platform", "/api/platform"],
  // Exact paths inside the protected ones that stay open without a session. These handlers check
  // the cookie themselves, or are the way in (login, code, forgot and reset password).
  publicPaths: [
    "/platform/auth/login",
    "/platform/auth/forgot-password",
    "/platform/auth/reset-password",
    "/api/platform/auth/login",
    "/api/platform/auth/otp/request",
    "/api/platform/auth/otp/verify",
    "/api/platform/auth/forgot-password",
    "/api/platform/auth/reset-password",
    "/api/platform/auth/refresh",
    "/api/platform/auth/logout",
  ],
};
