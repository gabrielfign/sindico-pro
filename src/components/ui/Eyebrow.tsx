import { ReactNode } from "react";

interface EyebrowProps {
  children: ReactNode;
  tone?: "brand" | "navy" | "muted";
  className?: string;
}

const TONE_CLASSES = {
  brand: "text-brand-600",
  navy: "text-navy",
  muted: "text-text-soft",
};

export default function Eyebrow({
  children,
  tone = "brand",
  className = "",
}: EyebrowProps) {
  return (
    <p
      className={`text-xs font-semibold tracking-[0.18em] uppercase ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </p>
  );
}
