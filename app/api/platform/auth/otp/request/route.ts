import type { NextRequest } from "next/server";
import { parseEmail, requestOtp } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

export const POST = async (request: NextRequest) => {
  try {
    const parsed = parseEmail(await request.json().catch(() => null));
    if (!parsed.ok) return response.error("VALIDATION_ERROR", { details: parsed.errors });

    await requestOtp(parsed.value);
    // Same answer whether or not the email exists.
    return response.ok(null, { message: "If the account exists, a sign-in code was sent to its email." });
  } catch (err) {
    return response.unexpected(err, "platform-auth.otp-request");
  }
};
