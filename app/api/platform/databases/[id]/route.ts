import { connection, type NextRequest } from "next/server";
import { getDatabase } from "@/lib/databases";
import { isDatabaseId } from "@/lib/databases/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

type Context = { params: Promise<{ id: string }> };

// One institution's database: connection facts (never the URL), latest size and the last measurements.
export const GET = async (request: NextRequest, { params }: Context) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isDatabaseId(id)) return response.error("NOT_FOUND");
    const detail = await getDatabase(id);
    return detail ? response.ok(detail) : response.error("NOT_FOUND");
  } catch (err) {
    return response.unexpected(err, "databases.get");
  }
};
