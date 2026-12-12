import type { NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { testDatabaseUrl } from "@/lib/tenants";
import { parseTestConnection } from "@/lib/tenants/validation";

// "Test connection" in the wizard. Nothing is stored. A failed connection is still a 200: the
// answer is { connected: false, message }, which the screen shows next to the button.
export const POST = async (request: NextRequest) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const parsed = parseTestConnection(await request.json().catch(() => null));
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    return response.ok(await testDatabaseUrl(parsed.value.databaseUrl));
  } catch (err) {
    return response.unexpected(err, "tenants.test-connection");
  }
};
