import { connection, type NextRequest } from "next/server";
import { getPaymentDetail } from "@/lib/payments";
import { isPaymentId } from "@/lib/payments/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

type Context = { params: Promise<{ paymentId: string }> };

// One payment with its institution and proof link (the payment page).
export const GET = async (request: NextRequest, { params }: Context) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { paymentId } = await params;
    if (!isPaymentId(paymentId)) return response.error("NOT_FOUND");
    const result = await getPaymentDetail(paymentId);
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data);
  } catch (err) {
    return response.unexpected(err, "payments.get");
  }
};
