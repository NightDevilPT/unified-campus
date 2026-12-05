import Redis from "ioredis";
import { config } from "@/config";
import { withJitter } from "@/utils/jitter";

// Every key gets an expiry. Priority: expireAt, then ttlSec, then this default (with jitter).
const DEFAULT_TTL_SEC = 300;

type SetOptions = {
  ttlSec?: number; // expire after this many seconds
  expireAt?: Date; // expire at this exact time (wins over ttlSec)
};

export class RedisService {
  private redis?: Redis;

  // The connection opens on first use, so importing this file never fails at build time.
  get client(): Redis {
    if (!this.redis) {
      this.redis = new Redis(config.redis.url, { maxRetriesPerRequest: 1, connectTimeout: 2000, commandTimeout: 1000 });
    }
    return this.redis;
  }

  // Values are stored as JSON, so objects and arrays work.
  async get<T>(key: string): Promise<T | null> {
    const raw = await this.client.get(key);
    return raw === null ? null : (JSON.parse(raw) as T);
  }

  async set(key: string, value: unknown, { ttlSec, expireAt }: SetOptions = {}): Promise<void> {
    const data = JSON.stringify(value);
    if (expireAt) await this.client.set(key, data, "PXAT", expireAt.getTime());
    else await this.client.set(key, data, "EX", ttlSec ?? withJitter(DEFAULT_TTL_SEC));
  }

  // Adds 1 to a counter and returns the new value. The expiry is set together with the
  // increment (MULTI is atomic), so a counter can never be left without one. Needs Redis 7+.
  async incr(key: string, ttlSec: number): Promise<number> {
    const results = await this.client.multi().incr(key).expire(key, ttlSec, "NX").exec();
    const [error, value] = results?.[0] ?? [new Error("Redis transaction failed"), null];
    if (error) throw error;
    return value as number;
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  // Cache-aside: return the cached value, or load it (e.g. from the DB), cache it and return it.
  async getOrSet<T>(key: string, loader: () => Promise<T>, options?: SetOptions): Promise<T> {
    const cached = await this.get<T>(key);
    if (cached !== null) return cached;
    const fresh = await loader();
    await this.set(key, fresh, options);
    return fresh;
  }

  async ping(): Promise<boolean> {
    return (await this.client.ping()) === "PONG";
  }
}

// One shared instance (kept on globalThis so dev reloads do not open new connections).
const globalForRedis = globalThis as unknown as { redisService?: RedisService };
export const redisService = (globalForRedis.redisService ??= new RedisService());
