const STEPS = [
  {
    title: "Contact us",
    text: "Tell us about your institution and what you need.",
  },
  {
    title: "We set it up",
    text: "We create your institution and switch on the modules you chose.",
  },
  {
    title: "You receive your web address",
    text: "Your institution gets its own address and your admin account.",
  },
  {
    title: "Your admin gets started",
    text: "The admin signs in at that address, creates roles and invites everyone else.",
  },
];

const HowItWorks = () => (
  <section id="how" className="scroll-mt-20 border-t bg-muted/40 px-6 py-18">
    <div className="mx-auto max-w-6xl">
      <div className="mb-9 max-w-3xl">
        <div className="text-xs font-bold tracking-widest text-primary">
          HOW IT WORKS
        </div>
        <h2 className="mt-2 text-3xl leading-tight font-bold">
          From first contact to first day of use.
        </h2>
      </div>
      <ol className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li key={step.title} className="relative flex flex-col gap-2.5">
            {i < STEPS.length - 1 && (
              <span className="absolute top-4 left-12 -right-3 hidden h-px bg-border lg:block" />
            )}
            <span className="relative flex size-8.5 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
              {i + 1}
            </span>
            <h3 className="font-bold">{step.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {step.text}
            </p>
          </li>
        ))}
      </ol>
    </div>
  </section>
);

export default HowItWorks;
