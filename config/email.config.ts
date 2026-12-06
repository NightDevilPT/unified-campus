export const emailConfig = {
  // Read when first used, so a build without email settings still works.
  get user(): string {
    const user = process.env.EMAIL_ID;
    if (!user) throw new Error("EMAIL_ID is not set");
    return user;
  },
  // Google app password (not the normal account password).
  get password(): string {
    const password = process.env.EMAIL_PASSWORD;
    if (!password) throw new Error("EMAIL_PASSWORD is not set");
    return password;
  },
};
