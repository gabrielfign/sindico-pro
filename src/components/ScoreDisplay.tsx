interface ScoreDisplayProps {
  score: number;
  size?: "sm" | "md" | "lg";
}

function getScoreColor(score: number) {
  if (score >= 80) return { text: "text-emerald-600", bg: "bg-emerald-500", track: "text-emerald-100" };
  if (score >= 60) return { text: "text-amber-600", bg: "bg-amber-500", track: "text-amber-100" };
  return { text: "text-red-600", bg: "bg-red-500", track: "text-red-100" };
}

export default function ScoreDisplay({ score, size = "md" }: ScoreDisplayProps) {
  const colors = getScoreColor(score);

  const sizeConfig = {
    sm: { container: "w-12 h-12", text: "text-sm font-bold" },
    md: { container: "w-20 h-20", text: "text-xl font-bold" },
    lg: { container: "w-28 h-28", text: "text-3xl font-bold" },
  };

  const config = sizeConfig[size];
  const radius = size === "sm" ? 18 : size === "md" ? 32 : 48;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (score / 100) * circumference;
  const viewBox = size === "sm" ? "0 0 44 44" : size === "md" ? "0 0 76 76" : "0 0 108 108";
  const center = size === "sm" ? 22 : size === "md" ? 38 : 54;
  const strokeWidth = size === "sm" ? 4 : size === "md" ? 6 : 8;

  return (
    <div className={`relative ${config.container} flex items-center justify-center`}>
      <svg className="absolute inset-0 -rotate-90" viewBox={viewBox}>
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          className={colors.track}
        />
        <circle
          cx={center}
          cy={center}
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className={colors.text}
        />
      </svg>
      <span className={`${config.text} ${colors.text}`}>{score}</span>
    </div>
  );
}
