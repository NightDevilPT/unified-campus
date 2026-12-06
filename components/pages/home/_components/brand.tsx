import Link from "next/link";
import { GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

// Logo and name, used in the header and the footer.
const Brand = ({ className }: { className?: string }) => (
  <Link href="/" className={cn("flex items-center gap-2.5 font-bold", className)}>
    <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
      <GraduationCap className="size-[18px]" />
    </span>
    Unified-Campus
  </Link>
);

export default Brand;
