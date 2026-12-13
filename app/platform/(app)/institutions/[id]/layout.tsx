import type { ReactNode } from "react";
import PaymentsProvider from "@/components/context/payments-context";

export const instant = false; // reads the id and the signed-in user: nothing to prerender

// Everything under one institution (detail, setup) can read its payments.
const InstitutionLayout = async ({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  return <PaymentsProvider tenantId={id}>{children}</PaymentsProvider>;
};

export default InstitutionLayout;
