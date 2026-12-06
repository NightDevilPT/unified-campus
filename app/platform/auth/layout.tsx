import type { Metadata } from "next";
import type { ReactNode } from "react";
import Logo from "@/components/shared/logo";

export const metadata: Metadata = {
  title: "Super Admin sign in | Unified-Campus",
  description: "Platform owner area",
};

// Split screen for every page under /platform/auth: the intro on the left, the form on the right.
const AuthLayout = ({ children }: { children: ReactNode }) => (
  <div className="flex min-h-dvh flex-wrap text-sm">
    <aside className="flex flex-[1_1_420px] flex-col justify-between gap-8 border-r bg-[color-mix(in_srgb,var(--primary)_18%,var(--background))] p-12">
      <Logo className="text-lg" />
      <div>
        <p className="max-w-[420px] text-[32px] leading-tight font-bold">
          One platform for every institution you run.
        </p>
        <p className="mt-3 max-w-[420px] text-muted-foreground">
          Add institutions, switch on their modules, record payments and keep
          every institution&apos;s access in order.
        </p>
      </div>
      <p className="text-xs text-muted-foreground">Platform owner area</p>
    </aside>
    <main className="flex flex-[1_1_420px] items-center justify-center px-6 py-12">
      {children}
    </main>
  </div>
);

export default AuthLayout;
