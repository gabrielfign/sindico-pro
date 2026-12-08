interface StatusBadgeProps {
  status: string;
  size?: "sm" | "md" | "lg";
}

const statusConfig: Record<string, { label: string; bg: string; text: string; ring: string }> = {
  GOOD: {
    label: "Bom",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    ring: "ring-emerald-600/20",
  },
  ATTENTION: {
    label: "Atenção",
    bg: "bg-amber-50",
    text: "text-amber-700",
    ring: "ring-amber-600/20",
  },
  CRITICAL: {
    label: "Crítico",
    bg: "bg-red-50",
    text: "text-red-700",
    ring: "ring-red-600/20",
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
            ? "bg-emerald-500"
            : status === "CRITICAL"
            ? "bg-red-500"
            : "bg-amber-500"
        }`}
      />
      {config.label}
    </span>
  );
}
