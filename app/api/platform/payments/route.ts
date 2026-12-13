import { connection, type NextRequest } from "next/server";
import { listAllPayments } from "@/lib/payments";
import { parsePlatformPaymentList } from "@/lib/payments/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// Payments of every institution, newest first (filters: status, due soon, institution name).
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const parsed = parsePlatformPaymentList(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const { items, ...page } = await listAllPayments(parsed.value);
    return response.list(items, page);
  } catch (err) {
    return response.unexpected(err, "payments.listAll");
  }
};
