import "dotenv/config";
import {
  defineConfig as ormConfig,
  postgres17,
  postgresDriver,
} from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

// Tenant (institution) database. The SAME schema is applied to every institution's own
// database. The connection below is only a DEV default: in production there is no single
// URL, so each institution's decrypted URL is passed per run with `--db <url>`
// (activation job and release migration job).
// Layout:  prisma/tenant/schema/     your .prisma files (enum.prisma + one file per table)
//          prisma/tenant/migration/  all migrations (generated, committed)
//          prisma/tenant/generated/  contract.json + contract.d.ts (generated, never edit)
// Run with: prisma <command> --config prisma.tenant.config.ts   (see npm scripts)
export default definePrismaConfig({
  skills: {
    agents: ["claude"],
  },
  orm: ormConfig({
    contract: {
      path: "./prisma/tenant/schema/*.prisma",
      requiredCapabilities: [...postgres17, ...postgresDriver],
    },
    output: "./prisma/tenant/generated",
    migrations: { dir: "./prisma/tenant/migration" },
    db: { connection: process.env["TENANT_DATABASE_URL"]! },
  }),
});
