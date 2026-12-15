import type { NextRequest } from "next/server";
import { changeAdmin } from "@/lib/platform-admins";
import { isAdminId, parseAdminAction } from "@/lib/platform-admins/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { response } from "@/lib/services/response/response.service";

type Context = { params: Promise<{ id: string }> };

// One row action: { action: "disable" | "enable" | "reset_password" | "resend_invite" }.
export const PATCH = async (request: NextRequest, { params }: Context) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const { id } = await params;
    if (!isAdminId(id)) return response.error("NOT_FOUND");
    const parsed = parseAdminAction(await request.json().catch(() => null));
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const result = await changeAdmin(id, parsed.value, auth.data.user, request);
    if (!result.ok) return response.error(result.error.code, result.error);
    const { emailed } = result.data;
    return response.ok(result.data, {
      message:
        emailed === false ? "The email could not be sent. Try again." : "Done.",
    });
  } catch (err) {
    return response.unexpected(err, "admins.change");
  }
};
