import type { Metadata } from "next";
import type { ReactNode } from "react";
import TenantsProvider from "@/components/context/tenants-context";

// The page depends on the signed-in user, so there is nothing to prerender.
export const instant = false;

export const metadata: Metadata = {
  title: "Module management | Unified-Campus Platform",
};

const ModulesLayout = ({ children }: { children: ReactNode }) => (
  <TenantsProvider>{children}</TenantsProvider>
);

export default ModulesLayout;
