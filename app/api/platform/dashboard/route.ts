import { connection, type NextRequest } from "next/server";
import { getDashboard } from "@/lib/dashboard";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// The numbers and short lists of the platform dashboard.
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    return response.ok(await getDashboard());
  } catch (err) {
    return response.unexpected(err, "dashboard.get");
  }
};
