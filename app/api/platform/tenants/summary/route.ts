import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { getTenantSummary } from "@/lib/tenants";

export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    return response.ok(await getTenantSummary());
  } catch (err) {
    return response.unexpected(err, "tenants.summary");
  }
};
