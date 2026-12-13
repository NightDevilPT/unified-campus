import type { NextRequest } from "next/server";
import { changePayment, updatePayment } from "@/lib/payments";
import {
  isPaymentId,
  parseChangePayment,
  parseEditPayment,
} from "@/lib/payments/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { isTenantId } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string; paymentId: string }> };

// Verifies a pending payment ({ action: "verify" }), voids one ({ action: "void", reason }) or corrects one
// ({ action: "edit", amount, method, referenceNo, paidOn, periodFrom, periodTo, notes }).
export const PATCH = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id, paymentId } = await params;
    if (!isTenantId(id) || !isPaymentId(paymentId))
      return response.error("NOT_FOUND");
    const body = await request.json().catch(() => null);
    const editing =
      !!body &&
      typeof body === "object" &&
      "action" in body &&
      body.action === "edit";
    if (editing) {
      const parsed = parseEditPayment(body);
      if (!parsed.ok)
        return response.error("VALIDATION_ERROR", { details: parsed.errors });
      const result = await updatePayment(
        id,
        paymentId,
        parsed.value,
        auth.data.user,
        request,
      );
      if (!result.ok) return response.error(result.error.code, result.error);
      return response.ok(result.data, { message: "Payment updated." });
    }

    const parsed = parseChangePayment(body);
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });
    const result = await changePayment(
      id,
      paymentId,
      parsed.value,
      auth.data.user,
      request,
    );
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, {
      message:
        parsed.value.action === "verify"
          ? "Payment verified."
          : "Payment voided.",
    });
  } catch (err) {
    return response.unexpected(err, "payments.change");
  }
};
