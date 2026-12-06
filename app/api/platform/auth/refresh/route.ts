import { connection, NextResponse, type NextRequest } from "next/server";
import { clearedSessionCookie, renewSession, safeNext, SESSION_COOKIE, sessionCookie, toView } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

// POST: for fetch calls (JSON answer). Renews the access token while the refresh window is open.
export const POST = async (request: NextRequest) => {
  try {
    const renewed = await renewSession(request.cookies.get(SESSION_COOKIE)?.value);
    if (!renewed) {
      const res = await response.error("UNAUTHORIZED");
      res.cookies.set(...clearedSessionCookie());
      return res;
    }
    const res = await response.ok(toView(renewed.user), { message: "Session renewed." });
    res.cookies.set(...sessionCookie(renewed.session));
    return res;
  } catch (err) {
    return response.unexpected(err, "platform-auth.refresh");
  }
};

// GET: for page loads. A layout that finds an expired token sends the browser here; it goes back to
// ?next= (a path inside /platform only), or to the login page when the session cannot be renewed.
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const renewed = await renewSession(request.cookies.get(SESSION_COOKIE)?.value);
    const target = renewed ? safeNext(request.nextUrl.searchParams.get("next")) : "/platform/login";
    const res = NextResponse.redirect(new URL(target, request.nextUrl));
    res.cookies.set(...(renewed ? sessionCookie(renewed.session) : clearedSessionCookie()));
    return res;
  } catch (err) {
    return response.unexpected(err, "platform-auth.refresh");
  }
};
