import type { NextRequest } from "next/server";
import { clearedSessionCookie, contextOf, SESSION_COOKIE, signOut } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

export const POST = async (request: NextRequest) => {
  try {
    await signOut(request.cookies.get(SESSION_COOKIE)?.value, contextOf(request.headers));
    const res = await response.ok(null, { message: "Signed out." });
    res.cookies.set(...clearedSessionCookie());
    return res;
  } catch (err) {
    return response.unexpected(err, "platform-auth.logout");
  }
};
