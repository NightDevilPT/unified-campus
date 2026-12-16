import type { NextRequest } from "next/server";
import { measureAllDatabases } from "@/lib/databases";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// "Measure all sizes": checks every institution's database and saves a size row for each one that answers.
export const POST = async (request: NextRequest) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    return response.ok(await measureAllDatabases());
  } catch (err) {
    return response.unexpected(err, "databases.measureAll");
  }
};
