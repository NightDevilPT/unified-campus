import { connection, type NextRequest } from "next/server";
import { getPermissionCatalog } from "@/lib/permissions";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

export const GET = async (request: NextRequest) => {
  await connection(); // always run at request time, never frozen at build time
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    return response.ok(await getPermissionCatalog());
  } catch (err) {
    return response.unexpected(err, "permissions.catalog");
  }
};
