import { logger } from "@/lib/services/logger/logger.service";
import { hashPassword } from "@/utils/password";
import type { Seed } from "./index";

const log = logger.child("seed:super-admin");

const MIN_PASSWORD_LENGTH = 8;

// Creates the first Super Admin from SUPER_ADMIN env values. If that email already exists
// it is left untouched, so a re-run never resets a password someone has changed.
export const superAdminSeed: Seed = {
  name: "super-admin",
  clean: false, // true: delete this step's rows first (development only)
  seed: true, // false: skip this step
  async run(db) {
    const email = process.env.SUPER_ADMIN?.trim().toLowerCase();
    const password = process.env.SUPER_ADMIN_PASSWORD;
    const fullName = process.env.SEED_ADMIN_NAME ?? "Super Admin";
    if (!email || !password) throw new Error("SUPER_ADMIN and SUPER_ADMIN_PASSWORD must be set in .env");
    if (!email.includes("@")) throw new Error("SUPER_ADMIN is not a valid email");
    if (password.length < MIN_PASSWORD_LENGTH) {
      throw new Error(`SUPER_ADMIN_PASSWORD must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    const existing = await db.orm.public.PlatformUser.where({ email }).first();
    if (existing) {
      log.info("already exists, skipped", { email });
      return;
    }

    await db.orm.public.PlatformUser.create({
      fullName,
      email,
      passwordHash: await hashPassword(password),
      status: "active",
      mustChangePassword: true,
    });
    log.success("created", { email });
  },
};
