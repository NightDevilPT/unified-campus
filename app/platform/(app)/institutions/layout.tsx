import type { Metadata } from "next";
import type { ReactNode } from "react";
import TenantsProvider from "@/components/context/tenants-context";

export const metadata: Metadata = {
  title: "Institutions | Unified-Campus Platform",
};

const InstitutionsLayout = ({ children }: { children: ReactNode }) => (
  <TenantsProvider>{children}</TenantsProvider>
);

export default InstitutionsLayout;
