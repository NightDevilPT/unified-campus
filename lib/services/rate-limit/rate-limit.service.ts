import { logger } from "@/lib/services/logger/logger.service";
import { redisService } from "@/lib/services/redis/redis.service";

export type RateLimitResult = {
  allowed: boolean;
  limit: number;
  remaining: number;
  retryAfterSec: number; // seconds until the client can try again
};

const log = logger.child("rate-limit");

const MEMORY_MAX_KEYS = 10_000; // hard cap so fake IPs cannot fill memory
const REDIS_RETRY_MS = 10_000; // after a Redis error, use memory for this long

export class RateLimitService {
  private readonly memory = new Map<string, { count: number; resetAt: number }>();
  private redisDownUntil = 0;

  // Redis is the shared counter. If it is down, a per-instance memory counter takes over,
  // so limits (and login protection) never switch off.
  async check(key: string, limit: number, windowSec: number): Promise<RateLimitResult> {
    const now = Date.now();
    if (now >= this.redisDownUntil) {
      try {
        return await this.checkRedis(key, limit, windowSec * 1000, now);
      } catch (err) {
        this.redisDownUntil = now + REDIS_RETRY_MS;
        log.warn("redis unavailable, using memory limiter", err instanceof Error ? err.message : err);
      }
    }
    return this.checkMemory(key, limit, windowSec * 1000, now);
  }

  private async checkRedis(key: string, limit: number, windowMs: number, now: number): Promise<RateLimitResult> {
    const id = Math.floor(now / windowMs);
    // Sliding window: count hits in the current and previous window, and weight the previous
    // one by how much of it still overlaps. No burst at the window edge, and only 2 keys per client.
    const ttlSec = Math.ceil((windowMs * 2) / 1000);
    const [cur, prev] = await Promise.all([
      redisService.incr(`rl:${key}:${id}`, ttlSec),
      redisService.get<number>(`rl:${key}:${id - 1}`),
    ]);

    const elapsed = (now % windowMs) / windowMs;
    const used = (prev ?? 0) * (1 - elapsed) + cur;
    return {
      allowed: used <= limit,
      limit,
      remaining: Math.max(0, Math.floor(limit - used)),
      retryAfterSec: Math.max(1, Math.ceil((windowMs - (now % windowMs)) / 1000)),
    };
  }

  // Fixed-window fallback.
  private checkMemory(key: string, limit: number, windowMs: number, now: number): RateLimitResult {
    this.cleanup(now);
    let w = this.memory.get(key);
    if (!w || w.resetAt <= now) {
      w = { count: 0, resetAt: now + windowMs };
      this.memory.set(key, w);
    }
    w.count++;
    return {
      allowed: w.count <= limit,
      limit,
      remaining: Math.max(0, limit - w.count),
      retryAfterSec: Math.max(1, Math.ceil((w.resetAt - now) / 1000)),
    };
  }

  private cleanup(now: number): void {
    if (this.memory.size < 1000) return;
    for (const [k, w] of this.memory) if (w.resetAt <= now) this.memory.delete(k);
    // Still too big (attack): drop the oldest entries.
    for (const k of this.memory.keys()) {
      if (this.memory.size <= MEMORY_MAX_KEYS) break;
      this.memory.delete(k);
    }
  }
}

// One shared instance (kept on globalThis so dev reloads keep the counters).
const globalForRateLimit = globalThis as unknown as { rateLimitService?: RateLimitService };
export const rateLimitService = (globalForRateLimit.rateLimitService ??= new RateLimitService());
