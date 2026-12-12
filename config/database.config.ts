export const databaseConfig = {
  connectTimeoutMs: 5000, // how long "Test connection" waits for an institution's database
  // Read when first used, so a build without PLATFORM_DATABASE_URL still works.
  get platformUrl(): string {
    const url = process.env.PLATFORM_DATABASE_URL;
    if (!url) throw new Error("PLATFORM_DATABASE_URL is not set");
    return url;
  },
};
