import { randomBytes, scrypt } from "node:crypto";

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
