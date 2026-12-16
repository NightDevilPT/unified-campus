import type { NextRequest } from "next/server";
import { replaceDatabaseUrl } from "@/lib/databases";
import { isDatabaseId, parseReplaceUrl } from "@/lib/databases/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

type Context = { params: Promise<{ id: string }> };

// Replaces the institution's database URL ({ databaseUrl }). Existing data is not moved. Safe to repeat.
export const PUT = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isDatabaseId(id)) return response.error("NOT_FOUND");
    const parsed = parseReplaceUrl(await request.json().catch(() => null));
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await replaceDatabaseUrl(
      id,
      parsed.value,
      auth.data.user,
      request,
    );
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(result.data, {
      message: "The database URL was replaced.",
    });
  } catch (err) {
    return response.unexpected(err, "databases.replaceUrl");
  }
};
