import { connection, type NextRequest } from "next/server";
import { createAdmin, listAdmins } from "@/lib/platform-admins";
import {
  parseAdminList,
  parseCreateAdmin,
} from "@/lib/platform-admins/validation";
import { authenticate, SESSION_COOKIE } from "@/lib/platform-auth";
import { idempotencyService } from "@/lib/services/idempotency/idempotency.service";
import { response } from "@/lib/services/response/response.service";

// The platform admins (people who sign in to this portal), newest first.
export const GET = async (request: NextRequest) => {
  await connection();
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);

    const parsed = parseAdminList(
      Object.fromEntries(request.nextUrl.searchParams),
    );
    if (!parsed.ok)
      return response.error("VALIDATION_ERROR", { details: parsed.errors });

    const { items, ...page } = await listAdmins(
      parsed.value,
      auth.data.user.id,
    );
    return response.list(items, page);
  } catch (err) {
    return response.unexpected(err, "admins.list");
  }
};

// Adds a platform admin and emails the invite. Safe to repeat.
export const POST = async (request: NextRequest) => {
  try {
    const auth = await authenticate(request.cookies.get(SESSION_COOKIE)?.value);
    if (!auth.ok) return response.error(auth.error.code, auth.error);
    const { user } = auth.data;

    // The idempotency check hashes a copy of the body, so it must run before the body is read.
    return await idempotencyService.run(request, user.id, async () => {
      const parsed = parseCreateAdmin(await request.json().catch(() => null));
      if (!parsed.ok)
        return response.error("VALIDATION_ERROR", { details: parsed.errors });

      const result = await createAdmin(parsed.value, user, request);
      if (!result.ok) return response.error(result.error.code, result.error);
      return response.created(result.data, {
        message: result.data.inviteSent
          ? "Admin added. The invite email was sent."
          : "Admin added, but the invite email could not be sent. Send it again from the row menu.",
      });
    });
  } catch (err) {
    return response.unexpected(err, "admins.create");
  }
};
