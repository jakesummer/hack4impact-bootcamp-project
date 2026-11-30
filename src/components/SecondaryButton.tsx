import type { ReactNode } from "react";

interface SecondaryButtonProps {
  children: ReactNode;
  onClick: () => void;
  danger?: boolean;
}

export default function SecondaryButton({
  children,
  onClick,
  danger,
}: SecondaryButtonProps) {
  const color = danger
    ? "border-red-medium text-red-medium"
    : "border-black text-black";
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full flex justify-center py-3 text-lg rounded-lg border bg-white hover:bg-grayscale-6 cursor-pointer ${color}`}
    >
      {children}
    </button>
  );
}
