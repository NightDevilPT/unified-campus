import { connection } from "next/server";
import { config } from "@/config";
import { emailService } from "@/lib/services/email/email.service";
import { welcomeTemplate } from "@/lib/services/email/templates/welcome.template";
import { logger } from "@/lib/services/logger/logger.service";
import { redisService } from "@/lib/services/redis/redis.service";
import { response } from "@/lib/services/response/response.service";

const log = logger.child("HEALTH");

export const GET = async () => {
  await connection(); // always run at request time, never frozen at build time

  // Redis is not critical (rate limit falls back to memory), so Redis down = "degraded".
  const redis = await redisService.ping().then(
    (ok) => (ok ? "up" : "down"),
    (err) => {
      log.warn("redis check failed", err instanceof Error ? err.message : err);
      return "down";
    },
    );

  return response.ok({
    status: redis === "up" ? "ok" : "degraded",
    timestamp: new Date().toISOString(),
    uptimeSec: Math.round(process.uptime()),
    checks: { redis },
  });
};
