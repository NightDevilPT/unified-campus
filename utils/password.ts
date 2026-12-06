import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;
const COST = 16384; // scrypt N

// Slow, salted password hash. Stored as "scrypt$<N>$<salt hex>$<hash hex>" so the cost can
// change later and the login check can read it back from the string.
export const hashPassword = (password: string): Promise<string> =>
  new Promise((resolve, reject) => {
    const salt = randomBytes(16);
    scrypt(password, salt, KEY_LENGTH, { N: COST }, (err, key) =>
      err
        ? reject(err)
        : resolve(
            `scrypt$${COST}$${salt.toString("hex")}$${key.toString("hex")}`,
          ),
    );
  });

// Checks a password against a stored "scrypt$<N>$<salt hex>$<hash hex>" string. Returns false
// (never throws) for a wrong password or a stored value in any other format. Constant-time compare.
export const verifyPassword = (password: string, stored: string): Promise<boolean> =>
  new Promise((resolve) => {
    const [scheme, cost, salt, hash] = stored.split("$");
    if (scheme !== "scrypt" || !cost || !salt || !hash) return resolve(false);
    const expected = Buffer.from(hash, "hex");
    scrypt(password, Buffer.from(salt, "hex"), expected.length, { N: Number(cost) }, (err, key) =>
      resolve(!err && key.length === expected.length && timingSafeEqual(key, expected)),
    );
  });
