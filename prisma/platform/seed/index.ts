import { dbService, type PlatformDb } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { cleanPlatformDb } from "./clean";
import { moduleActionsSeed } from "./module-actions.seed";
import { modulesSeed } from "./modules.seed";
import { superAdminSeed } from "./super-admin.seed";
import { tenantsSeed } from "./tenants.seed";

// One seed step. It must be safe to run many times (check before it writes).
// `clean` and `seed` are its switches, set in its own file:
//   clean: true  -> delete this step's rows first, and the rows that depend on them (CLEAN_TABLES in
//                   clean.ts). Development only.
//   seed:  false -> the step is skipped.
// `--reset` (npm run platform:seed:reset) cleans every table whatever `clean` says, then seeds.
export type Seed = {
  name: string;
  clean: boolean;
  seed: boolean;
  run: (db: PlatformDb) => Promise<void>;
};

const log = logger.child("seed");

// To add more data later: create <name>.seed.ts that exports a Seed and add it here.
// Order matters (a step may need rows from an earlier one).
const seeds: Seed[] = [
  superAdminSeed,
  modulesSeed,
  moduleActionsSeed,
  tenantsSeed,
];

const main = async () => {
  try {
    const reset = process.argv.includes("--reset");
    const toClean = seeds.filter((s) => s.clean);
    if ((reset || toClean.length) && process.env.NODE_ENV === "production")
      throw new Error("Cleaning is not allowed in production");

    // Clean first (in one go, so a table is never deleted twice), then seed in order.
    if (reset) await cleanPlatformDb(dbService.platform());
    else if (toClean.length)
      await cleanPlatformDb(
        dbService.platform(),
        toClean.map((s) => s.name),
      );
    for (const seed of seeds) {
      if (!seed.clean && !reset)
        log.info(`${seed.name}: clean skipped (clean: false)`);
      if (!seed.seed) {
        log.info(`${seed.name}: seed skipped (seed: false)`);
        continue;
      }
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
