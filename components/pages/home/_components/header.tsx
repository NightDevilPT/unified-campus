import Link from "next/link";
import { Mail } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { ModeToggle } from "@/components/shared/theme-toggle";
import { cn } from "@/lib/utils";
import Logo from "@/components/shared/logo";

const NAV = [
  { label: "Home", href: "/" },
  { label: "Features", href: "#features" },
  { label: "How it works", href: "#how" },
  { label: "Contact", href: "#contact" },
];

const Header = () => (
  <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur">
    <div className="mx-auto flex h-[68px] max-w-6xl items-center gap-8 px-6">
      <Logo className="text-lg" />
      <nav
        aria-label="Main"
        className="hidden flex-1 gap-6 text-sm font-semibold text-muted-foreground md:flex"
      >
        {NAV.map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="hover:text-foreground"
          >
            {item.label}
          </Link>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-2 md:ml-0">
        <ModeToggle />
        <Link href="#contact" className={cn(buttonVariants({ size: "lg" }))}>
          <Mail data-icon="inline-start" />
          Contact us
        </Link>
      </div>
    </div>
  </header>
);

export default Header;
