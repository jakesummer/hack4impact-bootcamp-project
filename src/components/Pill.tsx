import type { ReactNode } from "react";

export default function Pill({
  className,
  children,
}: {
  className: string;
  children: ReactNode;
}) {
  return (
    <span
      className={`px-3 py-0.5 rounded-3xl text-sm border-2 border-solid ${className}`}
    >
      {children}
    </span>
  );
}
