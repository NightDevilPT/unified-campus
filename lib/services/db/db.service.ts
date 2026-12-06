import postgres from "@prisma/orm-postgres/runtime";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { config } from "@/config";
import { logger } from "@/lib/services/logger/logger.service";
import { decryptSecret } from "@/utils/secret";
import type { Contract } from "@/prisma/platform/generated/contract.d";
import contractJson from "@/prisma/platform/generated/contract.json" with { type: "json" };

const log = logger.child("db");

const platformContract = contractFromJson<Contract>(contractJson);
const createPlatformDb = () => postgres({ contract: platformContract, url: config.database.platformUrl });

export type PlatformDb = ReturnType<typeof createPlatformDb>;

// Server-only. One place to get a database: the platform db, or an institution's db.
export class DbService {
  readonly platformContract = platformContract;
  private platformClient?: PlatformDb;

  // The platform database client. One pool, kept on globalThis so dev reloads reuse it.
  platform(): PlatformDb {
    const g = globalThis as unknown as { platformDb?: PlatformDb };
    return (this.platformClient ??= g.platformDb ??= createPlatformDb());
  }

  // Finds one institution's database URL: reads the tenant_databases row on the platform
  // database and decrypts the stored URL. The URL is a secret, so never log it, cache it in
  // Redis or return it in a response.
  async tenantUrl(tenantId: string): Promise<string> {
    const row = await this.platform().orm.public.TenantDatabase.first({ tenantId });
    if (!row) throw new Error("Tenant database is not set up");
    if (!row.dbUrlEncrypted || !row.encryptionKeyId) {
      log.error("tenant database has no stored URL", { tenantId });
      throw new Error("Tenant database URL is missing");
    }

    const key = config.secrets.keys[row.encryptionKeyId];
    if (!key) {
      log.error("encryption key not available", { tenantId, keyId: row.encryptionKeyId });
      throw new Error("Encryption key for this tenant database is not available");
    }

    try {
      return decryptSecret(row.dbUrlEncrypted, key);
    } catch {
      // Wrong key or damaged value. Never include the value in the log.
      log.error("tenant database URL could not be decrypted", { tenantId, keyId: row.encryptionKeyId });
      throw new Error("Tenant database URL could not be read");
    }
  }
}

export const dbService = new DbService();
