import type { NextRequest } from "next/server";
import { getDatabase, measureDatabase } from "@/lib/databases";
import { isDatabaseId } from "@/lib/databases/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

type Context = { params: Promise<{ id: string }> };

// "Measure now" for one institution; answers the refreshed database facts.
export const POST = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isDatabaseId(id)) return response.error("NOT_FOUND");
    const result = await measureDatabase(id);
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok((await getDatabase(id))!, {
      message: result.data.error ?? "Measured.",
    });
  } catch (err) {
    return response.unexpected(err, "databases.measure");
  }
};
