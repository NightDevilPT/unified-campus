export const secretsConfig = {
  // Key that encrypts new secrets. Old keys stay in `keys` so old rows can still be read.
  get keyId(): string {
    const id = process.env.SECRETS_ENCRYPTION_KEY_ID;
    if (!id) throw new Error("SECRETS_ENCRYPTION_KEY_ID is not set");
    return id;
  },
  // JSON like {"k1":"<32 bytes, base64>"}
  get keys(): Record<string, string> {
    const raw = process.env.SECRETS_ENCRYPTION_KEYS;
    if (!raw) throw new Error("SECRETS_ENCRYPTION_KEYS is not set");
    return JSON.parse(raw) as Record<string, string>;
  },
};
