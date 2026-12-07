import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { listTenants } from "@/lib/tenants";
import { parseTenantList } from "@/lib/tenants/validation";

export const GET = async (request: NextRequest) => {
  await connection(); // always run at request time, never frozen at build time
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const parsed = parseTenantList(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const { items, ...page } = await listTenants(parsed.value);
    return response.list(items, page);
  } catch (err) {
    return response.unexpected(err, "tenants.list");
  }
};
