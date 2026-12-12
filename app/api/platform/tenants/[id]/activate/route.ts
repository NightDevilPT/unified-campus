import type { NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { activateTenant } from "@/lib/tenants";
import { isTenantId, parseActivateTenant } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string }> };

// Step 3 of the setup wizard: starts the institution (active or on trial). Safe to repeat.
export const POST = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");
    const parsed = parseActivateTenant(await request.json().catch(() => null));
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await activateTenant(
      id,
      parsed.value,
      auth.data.user,
      request,
    );
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, { message: "Institution activated." });
  } catch (err) {
    return response.unexpected(err, "tenants.activate");
  }
};
