import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

type LogoProps = {
  name?: string; // shown next to the mark; an institution can pass its own
  subtitle?: string; // small line under the name (for example the portal)
  href?: string;
  className?: string;
};

// Mark and name, used in headers, footers and sign-in pages.
const Logo = ({
  name = "Unified-Campus",
  subtitle,
  href = "/",
  className,
}: LogoProps) => (
  <Link
    href={href}
    className={cn("flex items-center gap-2.5 font-bold", className)}
  >
    <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
      <GraduationCap className="size-[18px]" />
    </span>
    {subtitle ? (
      <span className="flex flex-col leading-tight">
        {name}
        <span className="text-xs font-normal text-muted-foreground">{subtitle}</span>
      </span>
    ) : (
      name
    )}
  </Link>
);

export default Logo;
