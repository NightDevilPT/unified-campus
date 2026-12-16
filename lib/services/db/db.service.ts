import postgres from "@prisma/orm-postgres/runtime";
import pg from "pg";
import { contractFromJson } from "@prisma/orm-postgres/static";
import { config } from "@/config";
import { logger } from "@/lib/services/logger/logger.service";
import { decryptSecret } from "@/utils/secret";
import type { Contract } from "@/prisma/platform/generated/contract.d";
import contractJson from "@/prisma/platform/generated/contract.json" with { type: "json" };

const log = logger.child("db");

const platformContract = contractFromJson<Contract>(contractJson);
const createPlatformDb = () =>
  postgres({ contract: platformContract, url: config.database.platformUrl });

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

  // Connects to an institution's database, runs `work` and closes the connection. The URL is a secret: it
  // is never logged and never part of the error text (a short readable reason is returned instead).
  private async withClient<T>(
    url: string,
    work: (client: pg.Client) => Promise<T>,
  ): Promise<{ ok: true; value: T } | { ok: false; error: string }> {
    const client = new pg.Client({
      connectionString: url,
      connectionTimeoutMillis: config.database.connectTimeoutMs,
    });
    client.on("error", () => undefined); // a dropped idle connection must not crash the process
    try {
      await client.connect();
      return { ok: true, value: await work(client) };
    } catch (err) {
      const code = (err as { code?: string }).code ?? "";
      const text = err instanceof Error ? err.message : "";
      const error =
        code === "ECONNREFUSED"
          ? "Connection refused."
          : code === "ENOTFOUND" || code === "EAI_AGAIN"
            ? "Host not found."
            : code === "28P01" || code === "28000"
              ? "Sign-in to the database failed. Check the user and password."
              : code === "3D000"
                ? "The database does not exist."
                : /timeout|timed out/i.test(text) || code === "ETIMEDOUT"
                  ? "Connection timed out."
                  : /SSL|TLS/i.test(text)
                    ? "The secure connection (SSL) failed."
                    : "Could not connect to the database.";
      log.warn("database connection test failed", {
        code: code || undefined,
        host: this.hostOf(url),
      });
      return { ok: false, error };
    } finally {
      await client.end().catch(() => undefined);
    }
  }

  // Checks that a database URL answers (connect and run `select 1`). Used by the wizard and the
  // daily health job.
  async testConnection(
    url: string,
  ): Promise<{ ok: true } | { ok: false; error: string }> {
    const result = await this.withClient(url, (c) => c.query("select 1"));
    return result.ok ? { ok: true } : result;
  }

  // The size of the connected database in bytes (also proves the connection works).
  async databaseSize(
    url: string,
  ): Promise<{ ok: true; bytes: number } | { ok: false; error: string }> {
    const result = await this.withClient(url, async (c) => {
      const res = await c.query<{ size: string }>(
        "select pg_database_size(current_database()) as size",
      );
      return Number(res.rows[0]?.size ?? 0);
    });
    return result.ok ? { ok: true, bytes: result.value } : result;
  }

  // The same database? Two institutions must never share one. Compares host, port and database name.
  sameDatabase(a: string, b: string): boolean {
    try {
      const x = new URL(a);
      const y = new URL(b);
      const port = (u: URL) => u.port || "5432";
      return (
        x.hostname.toLowerCase() === y.hostname.toLowerCase() &&
        port(x) === port(y) &&
        x.pathname === y.pathname
      );
    } catch {
      return false;
    }
  }

  // The host part of a database URL, safe to show and log (never the user or password). Null if not a URL.
  hostOf(url: string): string | null {
    try {
      return new URL(url).hostname || null;
    } catch {
      return null;
    }
  }

  // Finds one institution's database URL: reads the tenant_databases row on the platform
  // database and decrypts the stored URL. The URL is a secret, so never log it, cache it in
  // Redis or return it in a response.
  async tenantUrl(tenantId: string): Promise<string> {
    const row = await this.platform().orm.public.TenantDatabase.first({
      tenantId,
    });
    if (!row) throw new Error("Tenant database is not set up");
    if (!row.dbUrlEncrypted || !row.encryptionKeyId) {
      log.error("tenant database has no stored URL", { tenantId });
      throw new Error("Tenant database URL is missing");
    }

    const key = config.secrets.keys[row.encryptionKeyId];
    if (!key) {
      log.error("encryption key not available", {
        tenantId,
        keyId: row.encryptionKeyId,
      });
      throw new Error(
        "Encryption key for this tenant database is not available",
      );
    }

    try {
      return decryptSecret(row.dbUrlEncrypted, key);
    } catch {
      // Wrong key or damaged value. Never include the value in the log.
      log.error("tenant database URL could not be decrypted", {
        tenantId,
        keyId: row.encryptionKeyId,
      });
      throw new Error("Tenant database URL could not be read");
    }
  }
}

export const dbService = new DbService();
