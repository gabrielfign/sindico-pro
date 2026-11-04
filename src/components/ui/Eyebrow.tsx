import { ReactNode } from "react";

interface EyebrowProps {
  children: ReactNode;
  tone?: "apg" | "navy" | "muted";
  className?: string;
}

const TONE_CLASSES = {
  apg: "text-apg-600",
  navy: "text-navy",
  muted: "text-text-soft",
};

export default function Eyebrow({
  children,
  tone = "apg",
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
