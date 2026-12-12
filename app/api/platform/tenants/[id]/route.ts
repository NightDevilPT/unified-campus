import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import {
  archiveTenant,
  getTenantDraft,
  readTenantInput,
  updateTenantDraft,
} from "@/lib/tenants";
import { isTenantId, parseUpdateTenant } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string }> };

export const GET = async (request: NextRequest, { params }: Context) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    const draft = isTenantId(id) ? await getTenantDraft(id) : null;
    return draft ? response.ok(draft) : response.error("NOT_FOUND");
  } catch (err) {
    return response.unexpected(err, "tenants.get");
  }
};

// Step 1 "Next" on a draft that already exists. The slug cannot be changed.
export const PATCH = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");
    const { fields, logo } = await readTenantInput(request);
    const parsed = parseUpdateTenant(fields);
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await updateTenantDraft(
      id,
      parsed.value,
      logo,
      auth.data.user,
      request,
    );
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, { message: "Changes saved." });
  } catch (err) {
    return response.unexpected(err, "tenants.update");
  }
};

// "Delete": the institution is archived, not removed.
export const DELETE = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isTenantId(id)) return response.error("NOT_FOUND");
    const result = await archiveTenant(id, auth.data.user, request);
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, { message: "Institution archived." });
  } catch (err) {
    return response.unexpected(err, "tenants.archive");
  }
};
