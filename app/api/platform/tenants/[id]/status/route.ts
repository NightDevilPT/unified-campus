import type { NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { setTenantStatus } from "@/lib/tenants";
import { isTenantId, parseTenantStatus } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string }> };

// Suspends an active institution ({ action: "suspend", reason }) or resumes a suspended one
// ({ action: "resume" }). Safe to repeat: asking for the state it is already in answers ok.
export const POST = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");
    const parsed = parseTenantStatus(await request.json().catch(() => null));
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await setTenantStatus(
      id,
      parsed.value,
      auth.data.user,
      request,
    );
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, {
      message:
        parsed.value.action === "suspend"
          ? "Institution suspended."
          : "Institution resumed.",
    });
  } catch (err) {
    return response.unexpected(err, "tenants.status");
  }
};
