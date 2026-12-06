import { createHash } from "node:crypto";
import type { NextRequest } from "next/server";
import { config } from "@/config";
import { dbService } from "@/lib/services/db/db.service";
import { logger } from "@/lib/services/logger/logger.service";
import { response } from "@/lib/services/response/response.service";
import type { ApiFailure, ApiSuccess } from "@/lib/services/response/types";
import { securityConfig } from "@/middlewares/security-headers/config";

const log = logger.child("idempotency");

// Makes a write (POST/PUT/PATCH) safe to repeat. The client sends an Idempotency-Key header
// (its format is checked by the security middleware). The first request runs and its response is
// saved in the platform idempotency_keys table; a repeat with the same key and the same request
// gets that saved response instead of running again.
export class IdempotencyService {
  // `scope` says who sent the key (signed-in user id, or the client address before sign-in), so
  // two people can use the same key. `handler` is the real work and returns the response.
  //   return idempotencyService.run(request, user.id, () => createTenant(input));
  async run(request: NextRequest, scope: string, handler: () => Promise<Response>): Promise<Response> {
    const key = request.headers.get(securityConfig.idempotencyKey.header);
    if (!key) return handler(); // the header is optional unless the security rules make it required

    const path = request.nextUrl.pathname;
    const orm = dbService.platform().orm.public.IdempotencyKey;
    const requestHash = createHash("sha256")
      .update(`${request.method}\n${path}\n${await request.clone().text()}`)
      .digest("hex");

    // The unique (scope, key) pair makes claiming the key atomic: only one request can create it.
    let id: string;
    try {
      const row = await orm.create({
        scope,
        key,
        method: request.method,
        path,
        requestHash,
        status: "processing",
        expiresAt: new Date(Date.now() + config.idempotency.ttlHours * 3_600_000),
      });
      id = row.id;
    } catch (err) {
      const existing = await orm.where({ scope, key }).first();
      if (!existing) throw err; // not a duplicate key: a real database error
      return this.answerRepeat(existing, requestHash);
    }

    let res: Response;
    try {
      res = await handler();
    } catch (err) {
      await orm.where({ id }).deleteAll(); // let the client retry
      throw err;
    }

    // Only a finished, successful JSON response is saved. An error (a validation 422, a 5xx) or a
    // non-JSON response frees the key, so the client can fix the request and retry with the same key.
    const isJson = res.headers.get("content-type")?.includes("application/json") ?? false;
    if (!res.ok || !isJson) {
      await orm.where({ id }).deleteAll();
      return res;
    }

    const body = await res.clone().json(); // timing meta is not saved: a replay gets fresh timing
    delete body.meta;
    await orm.where({ id }).updateAll({ status: "completed", responseStatus: res.status, responseBody: body });
    return res;
  }

  private async answerRepeat(
    row: { requestHash: string; status: string; responseStatus: number | null; responseBody: unknown },
    requestHash: string,
  ) {
    if (row.requestHash !== requestHash) {
      log.warn("key reused with a different request");
      return response.error("CONFLICT", { message: "This Idempotency-Key was already used for a different request." });
    }
    if (row.status !== "completed" || row.responseBody === null) {
      return response.error("CONFLICT", { message: "A request with this Idempotency-Key is still being processed." });
    }
    log.info("replayed saved response");
    return response.replay(row.responseBody as ApiSuccess<unknown> | ApiFailure);
  }
}

export const idempotencyService = new IdempotencyService();
