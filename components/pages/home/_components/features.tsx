import {
  Building2,
  ClipboardList,
  CreditCard,
  FileText,
  GraduationCap,
  LayoutGrid,
  Compass,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

const FEATURES: { icon: LucideIcon; title: string; text: string }[] = [
  {
    icon: Building2,
    title: "Separate data per institution",
    text: "Every institution has its own database and its own web address. One institution never sees another.",
  },
  {
    icon: LayoutGrid,
    title: "Modules on demand",
    text: "Use only the modules you need, each with its own start and end dates.",
  },
  {
    icon: ShieldCheck,
    title: "Roles and permissions",
    text: "Create roles and tick what each role may do in each module.",
  },
  {
    icon: GraduationCap,
    title: "Students and guardians",
    text: "Admissions, class or batch placement, and parent access in one place.",
  },
  {
    icon: Users,
    title: "Teachers and staff",
    text: "Keep teacher profiles and assignments, and give other staff the access they need.",
  },
  {
    icon: ClipboardList,
    title: "Custom forms",
    text: "Admission and other forms can be changed to fit your institution.",
  },
  {
    icon: Compass,
    title: "Fits any institution",
    text: "Schools, colleges, tuition and coaching centres. Rename Class, Course or Batch to match how you work.",
  },
  {
    icon: CreditCard,
    title: "Payments and validity",
    text: "Access follows the paid period. After the end date, access pauses until payment is recorded.",
  },
  {
    icon: FileText,
    title: "Audit and sign-in history",
    text: "Important changes and sign-ins are recorded and can be reviewed.",
  },
];

const Features = () => (
  <section id="features" className="scroll-mt-20 border-t px-6 py-18">
    <div className="mx-auto max-w-6xl">
      <div className="mb-9 max-w-3xl">
        <div className="text-xs font-bold tracking-widest text-primary">
          FEATURES
        </div>
        <h2 className="mt-2 text-3xl leading-tight font-bold">
          Everything an institution needs, in one portal.
        </h2>
        <p className="mt-2.5 max-w-xl text-muted-foreground">
          Your institution gets its own portal. Switch on the modules you need
          and set who can do what.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <div
            key={title}
            className="flex flex-col gap-3 rounded-xl border bg-card p-6"
          >
            <span className="flex size-11 items-center justify-center rounded-xl bg-primary/15 text-primary">
              <Icon className="size-[22px]" />
            </span>
            <h3 className="font-bold">{title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {text}
            </p>
          </div>
        ))}
      </div>
    </div>
  </section>
);

export default Features;
