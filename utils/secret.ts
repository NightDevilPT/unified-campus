import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// AES-256-GCM. Stored layout: iv (12 bytes) | auth tag (16 bytes) | ciphertext.
// `key` is 32 bytes, base64. The key id is stored beside the value so keys can rotate.
export const encryptSecret = (plain: string, key: string): Buffer => {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", Buffer.from(key, "base64"), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), data]);
};

export const decryptSecret = (stored: Uint8Array, key: string): string => {
  const buf = Buffer.from(stored);
  const decipher = createDecipheriv(
    "aes-256-gcm",
    Buffer.from(key, "base64"),
    buf.subarray(0, 12),
  );
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([
    decipher.update(buf.subarray(28)),
    decipher.final(),
  ]).toString("utf8");
};

// SHA-256 as hex. For tokens, which are long random values: only the hash is stored.
export const sha256Hex = (value: string): string => createHash("sha256").update(value).digest("hex");
