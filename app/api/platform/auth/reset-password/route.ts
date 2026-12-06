import type { NextRequest } from "next/server";
import { contextOf, parseResetPassword, resetPassword } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

export const POST = async (request: NextRequest) => {
  try {
    const parsed = parseResetPassword(await request.json().catch(() => null));
    if (!parsed.ok) return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await resetPassword(parsed.value, contextOf(request.headers));
    if (!result.ok) return response.error(result.error.code, result.error);
    return response.ok(null, { message: "Password changed. Sign in with the new password." });
  } catch (err) {
    return response.unexpected(err, "platform-auth.reset-password");
  }
};
