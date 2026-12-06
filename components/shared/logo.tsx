import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

type LogoProps = {
  name?: string; // shown next to the mark; an institution can pass its own
  href?: string;
  className?: string;
};

// Mark and name, used in headers, footers and sign-in pages.
const Logo = ({
  name = "Unified-Campus",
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
    {name}
  </Link>
);

export default Logo;
