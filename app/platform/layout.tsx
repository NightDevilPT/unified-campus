import type { Metadata } from "next";
import type { ReactNode } from "react";
import PlatformAuthProvider from "@/components/context/platform-auth-context";

export const metadata: Metadata = {
  title: "Unified-Campus Platform",
  description: "Super Admin portal",
};

const PlatformLayout = ({ children }: { children: ReactNode }) => (
  <PlatformAuthProvider>{children}</PlatformAuthProvider>
);

export default PlatformLayout;
