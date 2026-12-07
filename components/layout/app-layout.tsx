"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LogOut } from "lucide-react";
import type { ReactNode } from "react";
import Logo from "@/components/shared/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator } from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { initials } from "@/utils/text";
import type { NavItem } from "./nav";
import UserNav, { type NavUser } from "./user-nav";

type AppLayoutProps = {
  items: NavItem[]; // the menu of this portal, see `nav.ts`
  homeHref: string; // where the logo and the first breadcrumb go
  subtitle: string; // the portal name under the logo ("Super Admin")
  user: NavUser | null; // null while it loads
  onSignOut: () => void;
  children: ReactNode;
};

// Sidebar, top bar and content area (wireframe H1) for every signed-in page. The portal's
// layout.tsx passes its own menu and user, so the same component serves platform and tenant.
const AppLayout = ({ items, homeHref, subtitle, user, onSignOut, children }: AppLayoutProps) => {
  const pathname = usePathname();
  // The item that owns this URL: the longest href that is the path or a parent of it. The home
  // item matches only its own URL, because every other URL of the portal starts with it.
  const current = items
    .filter((i) => pathname === i.href || (i.href !== homeHref && pathname.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <SidebarProvider style={{ "--sidebar-width": "15.5rem" } as React.CSSProperties}>
      <Sidebar>
        <SidebarHeader className="p-4 pb-2">
          <Logo href={homeHref} subtitle={subtitle} />
        </SidebarHeader>
        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                {items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton render={<Link href={item.href} />} isActive={item === current}>
                      <item.icon />
                      {item.label}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>
        <SidebarFooter className="border-t p-4">
          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <Avatar>
                  <AvatarFallback className="text-xs font-bold">{initials(user.name)}</AvatarFallback>
                </Avatar>
                <span className="flex-1 truncate text-[13px] font-semibold">{user.name}</span>
              </>
            ) : (
              <Skeleton className="h-8 flex-1" />
            )}
            <Button variant="ghost" size="icon" aria-label="Sign out" onClick={onSignOut}>
              <LogOut />
            </Button>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset>
        <header className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="md:hidden" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link href={homeHref} />}>{subtitle}</BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{current?.label ?? "Page not found"}</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Notifications">
              <Bell />
            </Button>
            <UserNav user={user} onSignOut={onSignOut} />
          </div>
        </header>
        <div className="flex flex-1 flex-col p-0">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default AppLayout;
