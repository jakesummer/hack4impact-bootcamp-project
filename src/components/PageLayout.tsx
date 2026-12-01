import type { ReactNode } from "react";
import PageHeading from "./PageHeading";
import PageSubheading from "./PageSubheading";

interface PageLayoutProps {
  title: string;
  description?: string;
  children: ReactNode;
}

export default function PageLayout({
  title,
  description,
  children,
}: PageLayoutProps) {
  return (
    <main className="flex flex-1 flex-col gap-8 bg-cream-light px-5 py-8 sm:px-10 lg:px-20">
      <header>
        <PageHeading>{title}</PageHeading>
        {description && <PageSubheading>{description}</PageSubheading>}
      </header>
      {children}
    </main>
  );
}
