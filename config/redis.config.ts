export const redisConfig = {
  // Read when first used, so a build without REDIS_URL still works.
  get url(): string {
    const url = process.env.REDIS_URL;
    if (!url) throw new Error("REDIS_URL is not set");
    return url;
  },
};
