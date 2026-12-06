import { NextResponse, type NextRequest } from "next/server";
import { config } from "@/config";
import { jwtService } from "@/lib/services/jwt/jwt.service";
import { response } from "@/lib/services/response/response.service";
import { platformAuthConfig } from "./config";

const { cookieName, loginPath } = config.jwt.platform;
const { protectedPaths, publicPaths } = platformAuthConfig;

const isProtected = (path: string) =>
  protectedPaths.some((p) => path === p || path.startsWith(`${p}/`));

// A quick gate in front of the paths listed in ./config.ts (the Super Admin pages and APIs): the
// request needs a cookie whose signature is ours. It checks nothing in the database. The real check
// (session not revoked, user active, token not expired) runs in the handlers and layouts that use
// `authenticate` / `checkSession`, because the proxy must not be the only line of defence.
// Returns a response to send (redirect or 401), or null to let the request continue.
export const guardPlatform = async (
  req: NextRequest,
  startedAt?: number,
): Promise<Response | null> => {
  const path = req.nextUrl.pathname;
  if (!isProtected(path) || publicPaths.includes(path)) return null;
  const isApi = path.startsWith("/api/");

  const token = req.cookies.get(cookieName)?.value;
  const known = token
    ? jwtService.verify(token, "access", { ignoreExpiration: true })
    : null;
  if (known?.realm === "platform") return null;

  if (isApi) return response.error("UNAUTHORIZED", { startedAt });
  const login = new URL(loginPath, req.nextUrl);
  login.searchParams.set("next", path + req.nextUrl.search);
  return NextResponse.redirect(login);
};
