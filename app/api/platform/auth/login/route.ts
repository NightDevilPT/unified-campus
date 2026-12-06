import type { NextRequest } from "next/server";
import { contextOf, parseLogin, sessionCookie, signIn, toView } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

export const POST = async (request: NextRequest) => {
  try {
    const parsed = parseLogin(await request.json().catch(() => null));
    if (!parsed.ok) return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await signIn(parsed.value, contextOf(request.headers));
    if (!result.ok) return response.error(result.error.code, result.error);

    const res = await response.ok(toView(result.data.user), { message: "Signed in." });
    res.cookies.set(...sessionCookie(result.data.session));
    return res;
  } catch (err) {
    return response.unexpected(err, "platform-auth.login");
  }
};
