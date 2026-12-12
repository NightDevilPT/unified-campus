import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { getTenantModules, saveTenantModules } from "@/lib/tenants";
import { isTenantId, parseSaveModules } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string }> };

// Step 2 of the setup wizard: the validity dates and the modules of one institution.
export const GET = async (request: NextRequest, { params }: Context) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    const setup = isTenantId(id) ? await getTenantModules(id) : null;
    return setup ? response.ok(setup) : response.error("NOT_FOUND");
  } catch (err) {
    return response.unexpected(err, "tenants.modules.get");
  }
};

// Saves step 2 ("Next"). It replaces the whole selection, so repeating it gives the same result.
export const PUT = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");
    const parsed = parseSaveModules(await request.json().catch(() => null));
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await saveTenantModules(
      id,
      parsed.value,
      auth.data.user,
      request,
    );
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, { message: "Modules saved." });
  } catch (err) {
    return response.unexpected(err, "tenants.modules.save");
  }
};
