import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { cleanPlatformDb } from "./clean";
import { moduleActionsSeed } from "./module-actions.seed";
import { modulesSeed } from "./modules.seed";
import { superAdminSeed } from "./super-admin.seed";
import { tenantsSeed } from "./tenants.seed";

// One seed step. It must be safe to run many times (check before it writes).
export type Seed = {
  name: string;
  run: (db: PlatformDb) => Promise<void>;
};

const log = logger.child("seed");

// To add more data later: create <name>.seed.ts that exports a Seed and add it here.
// Order matters (a step may need rows from an earlier one).
const seeds: Seed[] = [superAdminSeed, modulesSeed, moduleActionsSeed, tenantsSeed];

const main = async () => {
  try {
    if (process.argv.includes("--reset")) {
      if (process.env.NODE_ENV === "production") throw new Error("Reset is not allowed in production");
      await cleanPlatformDb(dbService.platform());
    }
    for (const seed of seeds) {
      log.info(`running ${seed.name}`);
      await seed.run(dbService.platform());
    }
    log.success("platform seed finished");
  } catch (err) {
    log.error("platform seed failed", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  } finally {
    await dbService.platform().close();
  }
};

void main();
