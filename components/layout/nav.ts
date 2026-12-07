import {
  Building2,
  ClipboardList,
  CreditCard,
  Database,
  FileText,
  LayoutDashboard,
  LayoutGrid,
  Lock,
  Mail,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { label: string; href: string; icon: LucideIcon };

// The menu of each portal (wireframe H1). A link to a page that is not built yet shows the 404 page.
export const platformNav: NavItem[] = [
  { label: "Dashboard", href: "/platform", icon: LayoutDashboard },
  { label: "Institutions", href: "/platform/institutions", icon: Building2 },
  { label: "Module management", href: "/platform/modules", icon: LayoutGrid },
  { label: "Subscriptions and payments", href: "/platform/payments", icon: CreditCard },
  { label: "Form builder", href: "/platform/forms", icon: ClipboardList },
  { label: "Platform admins", href: "/platform/admins", icon: Lock },
  { label: "Permission catalog", href: "/platform/permissions", icon: ShieldCheck },
  { label: "Email settings", href: "/platform/email", icon: Mail },
  { label: "Database configuration", href: "/platform/databases", icon: Database },
  { label: "Audit log", href: "/platform/audit-log", icon: FileText },
];

// Grows with the modules an institution has switched on and the role of the user (task 13).
export const tenantNav = (tenantId: string): NavItem[] => [
  { label: "Dashboard", href: `/tenant/${tenantId}`, icon: LayoutDashboard },
];
