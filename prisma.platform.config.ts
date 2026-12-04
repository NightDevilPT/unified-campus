import "dotenv/config";
import {
  defineConfig as ormConfig,
  postgres17,
  postgresDriver,
} from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

// Platform database: one fixed URL, read from the environment.
// Layout:  prisma/platform/schema/     your .prisma files (enum.prisma + one file per table)
//          prisma/platform/migration/  all migrations (generated, committed)
//          prisma/platform/generated/  contract.json + contract.d.ts (generated, never edit)
// Run with: prisma <command> --config prisma.platform.config.ts   (see npm scripts)
export default definePrismaConfig({
  skills: {
    agents: ["claude"],
  },
  orm: ormConfig({
    contract: {
      path: "./prisma/platform/schema/*.prisma",
      requiredCapabilities: [...postgres17, ...postgresDriver],
    },
    output: "./prisma/platform/generated",
    migrations: { dir: "./prisma/platform/migration" },
    db: { connection: process.env["PLATFORM_DATABASE_URL"]! },
  }),
});
