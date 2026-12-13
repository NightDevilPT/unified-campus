"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApi } from "@/hooks/use-api";
import { api } from "@/lib/services/api/api.service";
import type { PlatformUserView } from "@/lib/platform-auth/types";
import type {
  EmailInput,
  LoginInput,
  OtpInput,
  ResetPasswordInput,
} from "@/lib/platform-auth/validation";

// Super Admin sign-in state for the browser: who is signed in, and one state per auth action
// (sign in, sign in with a code, ask for a code, forgot password, reset password, sign out), each
// with its own `status`, `error?.details` (field errors for the form) and `message`.
// Mounted once in `app/platform/layout.tsx`; the tenant portal gets its own context later.
//
//   const { user, actions } = usePlatformAuth();
//   const res = await actions.signIn.run({ email, password });
//   if (res.success) router.push("/platform");   // or the reset flow when `mustChangePassword` is true
//   actions.signIn.isPending, actions.signIn.error?.details

// The browser cannot read config (server only), so these repeat config.jwt.platform and the API paths.
const LOGIN_PATH = "/platform/auth/login";
const PUBLIC_PAGES = [
  "/platform/auth/login",
  "/platform/auth/forgot-password",
  "/platform/auth/reset-password",
]; // no session expected here
const AUTH = "/api/platform/auth";

export type PlatformAuthStatus =
  "loading" | "authenticated" | "unauthenticated";

const useActions = (setUser: (user: PlatformUserView | null) => void) => {
  const me = useApi((_: void, signal) =>
    api.get<PlatformUserView>(`${AUTH}/me`, { signal }),
  );
  const signInCall = useApi((body: LoginInput, signal) =>
    api.post<PlatformUserView>(`${AUTH}/login`, body, { signal }),
  );
  const codeSignInCall = useApi((body: OtpInput, signal) =>
    api.post<PlatformUserView>(`${AUTH}/otp/verify`, body, { signal }),
  );
  const requestCode = useApi((body: EmailInput, signal) =>
    api.post<null>(`${AUTH}/otp/request`, body, { signal }),
  );
  const forgotPassword = useApi((body: EmailInput, signal) =>
    api.post<null>(`${AUTH}/forgot-password`, body, { signal }),
  );
  const resetPassword = useApi((body: ResetPasswordInput, signal) =>
    api.post<null>(`${AUTH}/reset-password`, body, { signal }),
  );
  const signOutCall = useApi((_: void, signal) =>
    api.post<null>(`${AUTH}/logout`, undefined, { signal }),
  );

  // The two sign-in calls also store the user they return.
  const { run: runSignIn } = signInCall;
  const { run: runCodeSignIn } = codeSignInCall;
  const { run: runSignOut } = signOutCall;
  const { run: runMe } = me;

  const signIn = useCallback(
    async (body: LoginInput) => {
      const res = await runSignIn(body);
      if (res.success) setUser(res.data as PlatformUserView);
      return res;
    },
    [runSignIn, setUser],
  );
  const signInWithCode = useCallback(
    async (body: OtpInput) => {
      const res = await runCodeSignIn(body);
      if (res.success) setUser(res.data as PlatformUserView);
      return res;
    },
    [runCodeSignIn, setUser],
  );
  const signOut = useCallback(async () => {
    const res = await runSignOut();
    setUser(null); // the cookie is cleared by the server; whatever the answer, this browser is signed out
    return res;
  }, [runSignOut, setUser]);
  const loadUser = useCallback(async () => {
    const res = await runMe();
    // A cancelled call (BAD_REQUEST, see the api client) says nothing about the session: leave the user as is.
    if (res.success) setUser(res.data as PlatformUserView);
    else if (res.error.code !== "BAD_REQUEST") setUser(null);
    return res;
  }, [runMe, setUser]);

  return {
    loadUser,
    actions: {
      signIn: { ...signInCall, run: signIn },
      signInWithCode: { ...codeSignInCall, run: signInWithCode },
      requestCode,
      forgotPassword,
      resetPassword,
      signOut: { ...signOutCall, run: signOut },
    },
  };
};

type PlatformAuthValue = {
  user: PlatformUserView | null;
  status: PlatformAuthStatus;
  isAuthenticated: boolean;
  mustChangePassword: boolean; // signed in with a temporary password: send them to the reset flow
  actions: ReturnType<typeof useActions>["actions"];
  refreshUser: () => Promise<unknown>; // ask the server who is signed in again
};

const PlatformAuthContext = createContext<PlatformAuthValue | null>(null);

const PlatformAuthProvider = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const pathname = usePathname();
  const isPublicPage = PUBLIC_PAGES.includes(pathname);
  const [user, setUser] = useState<PlatformUserView | null>(null);
  const [checked, setChecked] = useState(isPublicPage); // a login page has no session to look for
  const { loadUser, actions } = useActions(setUser);

  // The renewal failed or the session is gone: forget the user and go to the login page.
  const pathRef = useRef(pathname);
  useEffect(() => {
    pathRef.current = pathname;
  });
  useEffect(() => {
    api.configure({
      refreshPath: `${AUTH}/refresh`,
      onUnauthorized: () => {
        setUser(null);
        if (!PUBLIC_PAGES.includes(pathRef.current))
          router.replace(
            `${LOGIN_PATH}?next=${encodeURIComponent(pathRef.current)}`,
          );
      },
    });
  }, [router]);

  // On a page that needs a session, ask once who is signed in.
  useEffect(() => {
    if (isPublicPage) return;
    // A call cancelled by a remount (React Strict Mode runs every effect twice in development) answers
    // "failed": only the answer of the call that is still wanted may end the check.
    let wanted = true;
    void loadUser().then(() => wanted && setChecked(true));
    return () => {
      wanted = false;
    };
  }, [isPublicPage, loadUser]);

  // The check finished and nobody is signed in (no cookie, ended or revoked session): go to the sign-in
  // page and come back to this page after signing in. Never shows a page without a user.
  useEffect(() => {
    if (!isPublicPage && checked && !user)
      router.replace(`${LOGIN_PATH}?next=${encodeURIComponent(pathname)}`);
  }, [isPublicPage, checked, user, pathname, router]);

  const status: PlatformAuthStatus = user
    ? "authenticated"
    : checked
      ? "unauthenticated"
      : "loading";

  return (
    <PlatformAuthContext.Provider
      value={{
        user,
        status,
        isAuthenticated: !!user,
        mustChangePassword: user?.mustChangePassword ?? false,
        actions,
        refreshUser: loadUser,
      }}
    >
      {children}
    </PlatformAuthContext.Provider>
  );
};

export const usePlatformAuth = () => {
  const value = useContext(PlatformAuthContext);
  if (!value)
    throw new Error("usePlatformAuth must be used inside PlatformAuthProvider");
  return value;
};

export default PlatformAuthProvider;
