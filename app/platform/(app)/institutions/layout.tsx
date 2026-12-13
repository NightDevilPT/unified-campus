import type { Metadata } from "next";
import type { ReactNode } from "react";
import TenantsProvider from "@/components/context/tenants-context";

// Every page here depends on the signed-in user, so there is nothing to prerender: skip the
// instant-navigation check for this segment.
export const instant = false;

export const metadata: Metadata = {
  title: "Institutions | Unified-Campus Platform",
};

const InstitutionsLayout = ({ children }: { children: ReactNode }) => (
  <TenantsProvider>{children}</TenantsProvider>
);

export default InstitutionsLayout;
