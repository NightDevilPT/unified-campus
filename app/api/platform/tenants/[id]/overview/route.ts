import { connection, type NextRequest } from "next/server";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";
import { getTenantOverview } from "@/lib/tenants";
import { isTenantId } from "@/lib/tenants/validation";

type Context = { params: Promise<{ id: string }> };

// The detail page of one institution (overview).
export const GET = async (request: NextRequest, { params }: Context) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    const overview = isTenantId(id)
      ? await getTenantOverview(id, auth.data.user.id)
      : null;
    return overview ? response.ok(overview) : response.error("NOT_FOUND");
  } catch (err) {
    return response.unexpected(err, "tenants.overview");
  }
};
