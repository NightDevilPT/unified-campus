// Object storage (Cloudflare R2, through the S3 API). Read when first used, so a build without
// these values still works. Only the variable names are known here; the values live in `.env`.
const need = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not set`);
  return value;
};

export const storageConfig = {
  get endpoint(): string {
    return need("STORAGE_ENDPOINT");
  },
  get accessKeyId(): string {
    return need("STORAGE_ACCESS_KEY_ID");
  },
  get secretAccessKey(): string {
    return need("STORAGE_SECRET_ACCESS_KEY");
  },
  // One bucket for the whole platform; every institution has its own folder inside it (its slug).
  get bucket(): string {
    return need("STORAGE_BUCKET");
  },
  get region(): string {
    return process.env.STORAGE_REGION?.trim() || "auto"; // R2 uses "auto"; set it only for AWS S3
  },
  // Where signed links point (the bucket's own address), for the page policy's `img-src`. Empty when
  // storage is not set up, so a missing value never breaks a page.
  get imageSources(): string[] {
    try {
      const host = new URL(this.endpoint).host;
      return [`https://${host}`, `https://*.${host}`];
    } catch {
      return [];
    }
  },
  signedUrlTtlSec: 300, // how long a download link works
};
