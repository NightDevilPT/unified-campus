import { connection, type NextRequest } from "next/server";
import { listAuditLogs } from "@/lib/audit-logs";
import { parseAuditLogList } from "@/lib/audit-logs/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// The platform audit log, newest first (filters: module, result, from, to).
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const parsed = parseAuditLogList(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const { items, ...page } = await listAuditLogs(
      parsed.value,
      auth.data.user.id,
    );
    return response.list(items, page);
  } catch (err) {
    return response.unexpected(err, "auditLogs.list");
  }
};
