interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md" | "lg";
}

const statusConfig: Record<string, { label: string; bg: string; text: string; ring: string }> = {
  GOOD: {
    label: "Bom",
    bg: "bg-sage-soft",
    text: "text-moss",
    ring: "ring-sage/20",
  },
  ATTENTION: {
    label: "Atenção",
    bg: "bg-gold-soft",
    text: "text-[#8A6B2F]",
    ring: "ring-gold/20",
  },
  CRITICAL: {
    label: "Crítico",
    bg: "bg-clay-soft",
    text: "text-clay",
    ring: "ring-clay/20",
  },
};

export default function StatusBadge({ status, size = "md" }: StatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.ATTENTION;

  const sizeClasses = {
    sm: "px-2 py-0.5 text-xs",
    md: "px-2.5 py-1 text-sm",
    lg: "px-3.5 py-1.5 text-base",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ring-1 ring-inset ${config.bg} ${config.text} ${config.ring} ${sizeClasses[size]}`}
    >
      <span
        className={`mr-1.5 h-1.5 w-1.5 rounded-full ${
          status === "GOOD"
            ? "bg-sage"
            : status === "CRITICAL"
            ? "bg-clay"
            : "bg-gold"
        }`}
      />
      {config.label}
    </span>
  );
}
