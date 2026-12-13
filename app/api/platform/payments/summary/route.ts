import { connection, type NextRequest } from "next/server";
import { getPaymentsSummary } from "@/lib/payments";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// The four cards above the payments list.
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    return response.ok(await getPaymentsSummary());
  } catch (err) {
    return response.unexpected(err, "payments.summary");
  }
};
