"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { usePlatformAuth } from "@/components/context/platform-auth-context";
import AppLayout from "@/components/layout/app-layout";
import { platformNav } from "@/components/layout/nav";

// Every Super Admin page except the sign-in pages (those live in app/platform/auth).
const PlatformAppLayout = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const { user, actions } = usePlatformAuth();
  const signOut = async () => {
    await actions.signOut.run();
    router.replace("/platform/auth/login");
  };

  return (
    <AppLayout
      items={platformNav}
      homeHref="/platform"
      subtitle="Super Admin"
      user={user && { name: user.fullName, email: user.email }}
      onSignOut={signOut}
    >
      {children}
    </AppLayout>
  );
};

export default PlatformAppLayout;
