import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { slugAvailable } from "@/lib/tenants";
import { isTenantId, parseSlugCheck } from "@/lib/tenants/validation";

// `?slug=northfield&exceptId=<draft id>` -> { available }. An invalid slug is a 422 with the reason.
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const query = Object.fromEntries(request.nextUrl.searchParams);
    const parsed = parseSlugCheck(query);
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const exceptId =
      query.exceptId && isTenantId(query.exceptId) ? query.exceptId : undefined;
    return response.ok({
      available: await slugAvailable(parsed.value.slug, exceptId),
    });
  } catch (err) {
    return response.unexpected(err, "tenants.slug-check");
  }
};
