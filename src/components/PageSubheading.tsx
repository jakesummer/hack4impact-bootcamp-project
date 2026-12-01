import type { ReactNode } from "react";

interface PageSubheadingProps {
  children: ReactNode;
}

export default function PageSubheading({ children }: PageSubheadingProps) {
  return <p className="mt-2 text-base">{children}</p>;
}
