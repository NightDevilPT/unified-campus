import type { Metadata } from "next";
import type { ReactNode } from "react";
import AdminsProvider from "@/components/context/admins-context";

// The page depends on the signed-in user, so there is nothing to prerender.
export const instant = false;

export const metadata: Metadata = {
  title: "Platform admins | Unified-Campus Platform",
};

const AdminsLayout = ({ children }: { children: ReactNode }) => (
  <AdminsProvider>{children}</AdminsProvider>
);

export default AdminsLayout;
