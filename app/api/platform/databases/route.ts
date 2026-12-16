import { connection, type NextRequest } from "next/server";
import { listDatabases } from "@/lib/databases";
import { parseDatabaseList } from "@/lib/databases/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// Where each institution's data lives: host, latest size and health.
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const parsed = parseDatabaseList(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const { items, ...page } = await listDatabases(parsed.value);
    return response.list(items, page);
  } catch (err) {
    return response.unexpected(err, "databases.list");
  }
};
