import type { NextRequest } from "next/server";
import { contextOf, forgotPassword, parseEmail } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

export const POST = async (request: NextRequest) => {
  try {
    const parsed = parseEmail(await request.json().catch(() => null));
    if (!parsed.ok) return response.error("VALIDATION_ERROR", { details: parsed.errors });

    await forgotPassword(parsed.value, contextOf(request.headers));
    // Same answer whether or not the email exists.
    return response.ok(null, { message: "If the account exists, a reset link was sent to its email." });
  } catch (err) {
    return response.unexpected(err, "platform-auth.forgot-password");
  }
};
