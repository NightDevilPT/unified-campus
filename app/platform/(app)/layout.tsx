"use client";

import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { usePlatformAuth } from "@/components/context/platform-auth-context";
import AppLayout from "@/components/layout/app-layout";
import { platformNav } from "@/components/layout/nav";
import { Skeleton } from "@/components/ui/skeleton";

// Every Super Admin page except the sign-in pages (those live in app/platform/auth).
const PlatformAppLayout = ({ children }: { children: ReactNode }) => {
  const router = useRouter();
  const { user, status, actions } = usePlatformAuth();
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
      {/* No page content until a user is confirmed; without one the provider is already sending them to sign in. */}
      {status === "authenticated" ? (
        children
      ) : (
        <Skeleton className="m-5 h-96" />
      )}
    </AppLayout>
  );
};

export default PlatformAppLayout;
