import { secretsConfig } from "./secrets.config";
import { paymentConfig } from "./payment.config";
import { storageConfig } from "./storage.config";
import { databaseConfig } from "./database.config";
import { emailConfig } from "./email.config";
import { redisConfig } from "./redis.config";
import { jwtConfig } from "./jwt.config";
import { networkConfig } from "./network.config";
import { loggerConfig } from "./logger.config";
import { idempotencyConfig } from "./idempotency.config";

// The one config for the whole project: `import { config } from "@/config"`.
// Server-only. It reads env vars, so never import it in a client component.
export const config = {
  redis: redisConfig,
  logger: loggerConfig,
  idempotency: idempotencyConfig,
  jwt: jwtConfig,
  email: emailConfig,
  database: databaseConfig,
  network: networkConfig,
  secrets: secretsConfig,
  storage: storageConfig,
  payment: paymentConfig,
};
