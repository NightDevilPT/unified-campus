import { connection, type NextRequest } from "next/server";
import { listPayments, recordPayment } from "@/lib/payments";
import {
  parsePaymentList,
  parseRecordPayment,
} from "@/lib/payments/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { idempotencyService } from "@/lib/services/idempotency/idempotency.service";
import { response } from "@/lib/services/response/response.service";
import { readTenantInput } from "@/lib/tenants";
import { isTenantId } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string }> };

// The payments of one institution, newest first.
export const GET = async (request: NextRequest, { params }: Context) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");
    const parsed = parsePaymentList(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await listPayments(id, parsed.value);
    if (!result) return response.error("NOT_FOUND");
    const { items, ...page } = result;
    return response.list(items, page);
  } catch (err) {
    return response.unexpected(err, "payments.list");
  }
};

// Records a payment (multipart: the fields and an optional `proof` file). Safe to repeat.
export const POST = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    const { user } = auth.data;
    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");

    // The idempotency check hashes a copy of the body, so it must run before the body is read.
    return await idempotencyService.run(request, user.id, async () => {
      const { fields, logo: proof } = await readTenantInput(request, "proof");
      const parsed = parseRecordPayment(fields);
      if (!parsed.ok)
        return response.error("VALIDATION_ERROR", { details: parsed.errors });
      const result = await recordPayment(
        id,
        parsed.value,
        proof,
        user,
        request,
      );
      if (!result.ok) return response.error(result.error.code, result.error);
      return response.created(result.data, { message: "Payment recorded." });
    });
  } catch (err) {
    return response.unexpected(err, "payments.record");
  }
};
