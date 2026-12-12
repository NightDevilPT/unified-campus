import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { idempotencyService } from "@/lib/services/idempotency/idempotency.service";
import { response } from "@/lib/services/response/response.service";
import { createTenantDraft, listTenants, readTenantInput } from "@/lib/tenants";
import { parseCreateTenant, parseTenantList } from "@/lib/tenants/validation";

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

// Step 1 of the setup wizard: saves a new draft institution and its database. Safe to repeat.
export const POST = async (request: NextRequest) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    const { user } = auth.data;

    // The idempotency check hashes a copy of the body, so it must run before the body is read.
    return await idempotencyService.run(request, user.id, async () => {
      const { fields, logo } = await readTenantInput(request);
      const parsed = parseCreateTenant(fields);
      if (!parsed.ok)
        return response.error("VALIDATION_ERROR", { details: parsed.errors });

      const result = await createTenantDraft(parsed.value, logo, user, request);
      if (!result.ok) return response.error(result.error.code, result.error);
      return response.created(result.data, {
        message: "Institution saved as a draft.",
      });
    });
  } catch (err) {
    return response.unexpected(err, "tenants.create");
  }
};
