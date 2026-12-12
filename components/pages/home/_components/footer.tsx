import Link from "next/link";
import { Mail, Phone } from "lucide-react";
import Logo from "@/components/shared/logo";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "How it works", href: "#how" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Contact us", href: "#contact" },
      { label: "Support", href: "#contact" },
      { label: "Privacy policy", href: "#" },
      { label: "Terms of use", href: "#" },
    ],
  },
];

// The year is computed once and cached: Next.js does not allow a bare new Date() while prerendering.
const Year = async () => {
  "use cache";
  return new Date().getFullYear();
};

const Footer = () => (
  <footer className="border-t bg-muted/40 px-6 pt-14 pb-7">
    <div className="mx-auto max-w-6xl">
      <div className="grid gap-10 pb-9 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr]">
        <div className="flex flex-col gap-3 sm:col-span-2 lg:col-span-1">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-muted-foreground">
            One platform for schools, colleges, tuition and coaching centres.
            Each institution keeps its own data.
          </p>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Mail className="size-4" />
            support@unifiedcampus.example
          </span>
          <span className="flex items-center gap-2 text-sm text-muted-foreground">
            <Phone className="size-4" />
            +00 000 000 0000
          </span>
        </div>
        {COLUMNS.map((col) => (
          <div key={col.title} className="flex flex-col gap-2.5">
            <div className="text-sm font-bold">{col.title}</div>
            {col.links.map((link) => (
              <Link
                key={link.label}
                href={link.href}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {link.label}
              </Link>
            ))}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap justify-between gap-3 border-t pt-5 text-xs text-muted-foreground">
        <span>
          © <Year /> Unified-Campus. All rights reserved.
        </span>
        <span>Built for institutions of every size.</span>
      </div>
    </div>
  </footer>
);

export default Footer;
