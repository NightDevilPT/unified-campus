import Link from "next/link";
import {
  Check,
  CircleCheck,
  CalendarCheck,
  ChartColumn,
  CreditCard,
  GraduationCap,
  Mail,
  Users,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

const POINTS = [
  "Separate data per institution",
  "Only the modules you need",
  "Roles for every person",
];

const MODULES: { icon: LucideIcon; name: string; text: string; on: boolean }[] =
  [
    {
      icon: GraduationCap,
      name: "Students",
      text: "Admissions, classes and guardians",
      on: true,
    },
    {
      icon: Users,
      name: "Teacher",
      text: "Staff profiles and assignments",
      on: true,
    },
    {
      icon: CalendarCheck,
      name: "Attendance",
      text: "Daily and subject-wise",
      on: true,
    },
    {
      icon: CreditCard,
      name: "Fees",
      text: "Plans, dues and receipts",
      on: true,
    },
    {
      icon: ChartColumn,
      name: "Reports",
      text: "Summaries and exports",
      on: false,
    },
  ];

const Hero = () => (
  <section className="px-6 pt-16 pb-20">
    <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-14">
      <div className="min-w-[280px] flex-1 basis-[460px]">
        <Badge
          variant="outline"
          className="h-7 gap-2 px-3 text-xs font-semibold text-muted-foreground"
        >
          <CircleCheck className="text-primary" />
          Schools, colleges, tuition and coaching centres
        </Badge>
        <h1 className="mt-5 text-4xl leading-[1.1] font-bold tracking-tight md:text-5xl">
          One platform to run every institution.
        </h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          We set up your institution with its own web address, its own data and
          only the modules you need. Your staff, students and parents then use
          it every day.
        </p>
        <Link
          href="#contact"
          className={cn(buttonVariants({ size: "lg" }), "mt-7 h-11")}
        >
          <Mail data-icon="inline-start" />
          Contact us
        </Link>
        <ul className="mt-7 flex flex-wrap gap-5 text-sm text-muted-foreground">
          {POINTS.map((point) => (
            <li key={point} className="flex items-center gap-1.5">
              <Check className="size-3.5 text-primary" />
              {point}
            </li>
          ))}
        </ul>
      </div>

      <div className="relative min-w-[280px] flex-1 basis-[440px]">
        <div className="absolute -inset-6 rounded-[32px] bg-[radial-gradient(60%_60%_at_50%_40%,color-mix(in_srgb,var(--primary)_25%,transparent),transparent)]" />
        <div className="relative flex flex-col gap-2.5 rounded-2xl border bg-card p-5 shadow-2xl">
          <div className="flex items-center justify-between pb-2">
            <span className="font-bold">Modules for your institution</span>
            <span className="text-xs text-muted-foreground">
              Switch on what you need
            </span>
          </div>
          {MODULES.map(({ icon: Icon, name, text, on }) => (
            <div
              key={name}
              className="flex items-center gap-3 rounded-lg border bg-muted/40 px-3.5 py-3"
            >
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary/15 text-primary">
                <Icon className="size-[17px]" />
              </span>
              <div className="flex-1">
                <div className="text-sm font-bold">{name}</div>
                <div className="text-xs text-muted-foreground">{text}</div>
              </div>
              <Switch
                checked={on}
                aria-label={`${name} module`}
                className="pointer-events-none"
                tabIndex={-1}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  </section>
);

export default Hero;
