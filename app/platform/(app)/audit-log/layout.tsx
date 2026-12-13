import type { Metadata } from "next";
import type { ReactNode } from "react";

// The page depends on the signed-in user, so there is nothing to prerender.
export const instant = false;

export const metadata: Metadata = {
  title: "Audit log | Unified-Campus Platform",
};

const AuditLogLayout = ({ children }: { children: ReactNode }) => children;

export default AuditLogLayout;
