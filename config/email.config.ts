export const emailConfig = {
  // Read when first used, so a build without email settings still works.
  get user(): string {
    const user = process.env.EMAIL_ID;
    if (!user) throw new Error("EMAIL_ID is not set");
    return user;
  },
  // Public address of the app, used for links in mails. Never taken from a request header.
  get appUrl(): string {
    return (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  },
  // Google app password (not the normal account password).
  get password(): string {
    const password = process.env.EMAIL_PASSWORD;
    if (!password) throw new Error("EMAIL_PASSWORD is not set");
    return password;
  },
};
