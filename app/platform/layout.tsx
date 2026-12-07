import type { Metadata } from "next";
import type { ReactNode } from "react";
import PlatformAuthProvider from "@/components/context/platform-auth-context";

// Every platform page depends on who is signed in (and the auth provider reads the URL), so there is
// nothing to prerender: the route may block on navigation instead of streaming from a static shell.
export const instant = false;

export const metadata: Metadata = {
  title: "Unified-Campus Platform",
  description: "Super Admin portal",
};

const PlatformLayout = ({ children }: { children: ReactNode }) => (
  <PlatformAuthProvider>{children}</PlatformAuthProvider>
);

export default PlatformLayout;
