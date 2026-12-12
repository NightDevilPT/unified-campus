"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, LogOut } from "lucide-react";
import { useState, type ReactNode } from "react";
import { BreadcrumbContext } from "@/components/context/breadcrumb-context";
import Logo from "@/components/shared/logo";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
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
import { ScrollArea } from "@/components/ui/scroll-area";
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
// The window never scrolls: the top bar and the sidebar stay put, and only the page (and a long menu)
// scrolls inside a ScrollArea. A page must not add its own full-height scroll.
const AppLayout = ({
  items,
  homeHref,
  subtitle,
  user,
  onSignOut,
  children,
}: AppLayoutProps) => {
  const pathname = usePathname();
  const [pageLabel, setPageLabel] = useState<string | null>(null); // set by the page, see breadcrumb-context
  // The item that owns this URL: the longest href that is the path or a parent of it. The home
  // item matches only its own URL, because every other URL of the portal starts with it.
  const current = items
    .filter(
      (i) =>
        pathname === i.href ||
        (i.href !== homeHref && pathname.startsWith(`${i.href}/`)),
    )
    .sort((a, b) => b.href.length - a.href.length)[0];

  return (
    <SidebarProvider
      className="h-svh min-h-0"
      style={{ "--sidebar-width": "15.5rem" } as React.CSSProperties}
    >
      <Sidebar>
        <SidebarHeader className="p-4 pb-2">
          <Logo href={homeHref} subtitle={subtitle} />
        </SidebarHeader>
        <SidebarContent className="overflow-hidden">
          <ScrollArea className="min-h-0 flex-1">
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu>
                  {items.map((item) => (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        render={<Link href={item.href} />}
                        isActive={item === current}
                      >
                        <item.icon />
                        {item.label}
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </ScrollArea>
        </SidebarContent>
        <SidebarFooter className="border-t p-4">
          <div className="flex items-center gap-2.5">
            {user ? (
              <>
                <Avatar>
                  <AvatarFallback className="text-xs font-bold">
                    {initials(user.name)}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 truncate text-[13px] font-semibold">
                  {user.name}
                </span>
              </>
            ) : (
              <Skeleton className="h-8 flex-1" />
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Sign out"
              onClick={onSignOut}
            >
              <LogOut />
            </Button>
          </div>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="h-svh overflow-hidden">
        <header className="flex flex-none flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <div className="flex items-center gap-2">
            <SidebarTrigger className="md:hidden" />
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink render={<Link href={homeHref} />}>
                    {subtitle}
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  {pageLabel && current ? (
                    <BreadcrumbLink render={<Link href={current.href} />}>
                      {current.label}
                    </BreadcrumbLink>
                  ) : (
                    <BreadcrumbPage>
                      {current?.label ?? "Page not found"}
                    </BreadcrumbPage>
                  )}
                </BreadcrumbItem>
                {pageLabel && (
                  <>
                    <BreadcrumbSeparator />
                    <BreadcrumbItem>
                      <BreadcrumbPage>{pageLabel}</BreadcrumbPage>
                    </BreadcrumbItem>
                  </>
                )}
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
        <ScrollArea className="min-h-0 flex-1">
          <BreadcrumbContext.Provider value={setPageLabel}>
            <div className="flex min-h-full flex-col">{children}</div>
          </BreadcrumbContext.Provider>
        </ScrollArea>
      </SidebarInset>
    </SidebarProvider>
  );
};

export default AppLayout;
