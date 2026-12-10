"use client";

interface AvatarProps {
  name?: string | null;
  src?: string | null;
  size?: "sm" | "md" | "lg";
  ring?: boolean;
  className?: string;
}

const SIZE_MAP = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
};

function initials(name?: string | null): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0][0]?.toUpperCase() || "?";
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function hashColor(name?: string | null): string {
  const colors = [
    "bg-brand-400",
    "bg-moss",
    "bg-gold",
    "bg-clay",
    "bg-sage",
    "bg-brand-500",
    "bg-brand-600",
  ];
  let hash = 0;
  const str = name || "?";
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return colors[Math.abs(hash) % colors.length];
}

export default function Avatar({
  name,
  src,
  size = "md",
  ring = false,
  className = "",
}: AvatarProps) {
  const sizeClass = SIZE_MAP[size];
  const ringClass = ring
    ? "ring-2 ring-white ring-offset-2 ring-offset-bg"
    : "";

  if (src) {
    return (
      <img
        src={src}
        alt={name || "Avatar"}
        className={`${sizeClass} rounded-full object-cover ${ringClass} ${className}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${hashColor(name)} rounded-full flex items-center justify-center text-white font-bold ${ringClass} ${className}`}
      aria-label={name || "Avatar"}
    >
      {initials(name)}
    </div>
  );
}
