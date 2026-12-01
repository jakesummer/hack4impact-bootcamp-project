import type { ReactNode } from "react";

interface PageHeadingProps {
  children: ReactNode;
}

export default function PageHeading({ children }: PageHeadingProps) {
  return (
    <h1 className="font-cinzel text-4xl font-semibold text-green-medium">
      {children}
    </h1>
  );
}
