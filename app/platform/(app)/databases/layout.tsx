import type { Metadata } from "next";
import type { ReactNode } from "react";
import DatabasesProvider from "@/components/context/databases-context";

// The pages depend on the signed-in user, so there is nothing to prerender.
export const instant = false;

export const metadata: Metadata = {
  title: "Database configuration | Unified-Campus Platform",
};

const DatabasesLayout = ({ children }: { children: ReactNode }) => (
  <DatabasesProvider>{children}</DatabasesProvider>
);

export default DatabasesLayout;
