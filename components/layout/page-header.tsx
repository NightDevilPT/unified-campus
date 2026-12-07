import type { ReactNode } from "react";

type PageHeaderProps = {
  title: string;
  description?: string; // one line that says what the page is for
  actions?: ReactNode; // buttons on the right: the primary one last
};

// Title, description and actions at the top of a page, under the line of the top bar.
const PageHeader = ({ title, description, actions }: PageHeaderProps) => (
  <div className="flex flex-wrap items-end justify-between gap-3 px-5 pt-3">
    <div>
      <h1 className="text-2xl font-bold">{title}</h1>
      {description && <p className="mt-0.5 text-muted-foreground">{description}</p>}
    </div>
    {actions && <div className="flex gap-2">{actions}</div>}
  </div>
);

export default PageHeader;
