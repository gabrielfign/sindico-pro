import { EffortBreakdown, EffortSlice } from "@/lib/effort";

interface CommonProps {
  breakdown: EffortBreakdown;
}

interface FullProps extends CommonProps {
  variant: "full";
  title?: string;
  subtitle?: string;
  showHeader?: boolean;
}

interface CompactProps extends CommonProps {
  variant: "compact";
  showLegend?: boolean;
}

interface MiniProps extends CommonProps {
  variant: "mini";
  /** When false, only the stacked bar (percent shown elsewhere). Default true. */
  showPercent?: boolean;
}

export type EffortChartProps = FullProps | CompactProps | MiniProps;

export default function EffortChart(props: EffortChartProps) {
  if (props.variant === "full") return <FullChart {...props} />;
  if (props.variant === "compact") return <CompactChart {...props} />;
  return <MiniChart {...props} />;
}

/* ───────────────────────── FULL ───────────────────────── */

function FullChart({ breakdown, title, subtitle, showHeader = true }: FullProps) {
  if (breakdown.total === 0) {
    return <EmptyState />;
  }

  const sortedSlices = [...breakdown.slices].sort((a, b) => b.weight - a.weight);
  const dominant = breakdown.dominant;

  return (
    <div className="space-y-4">
      {showHeader && (
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-sm font-semibold text-gray-900">
              {title ?? "Distribuição de esforço"}
            </h3>
            {subtitle && <p className="text-xs text-gray-500 mt-0.5">{subtitle}</p>}
          </div>
          {dominant && dominant.weight > 0 && (
            <DominantBadge slice={dominant} />
          )}
        </div>
      )}

      <div className="space-y-2.5">
        {sortedSlices.map((slice) => (
          <BarRow key={slice.topic.key} slice={slice} />
        ))}
      </div>

      <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-[11px] text-gray-500">
        <span>
          {breakdown.totalItems} {breakdown.totalItems === 1 ? "item" : "itens"} computados
          {breakdown.reportCount > 1 ? ` em ${breakdown.reportCount} relatórios` : ""}
        </span>
        <span>Peso total: {breakdown.total.toFixed(1)}</span>
      </div>
    </div>
  );
}

function BarRow({ slice }: { slice: EffortSlice }) {
  const { topic, weight, percent, count } = slice;
  const isEmpty = weight === 0;

  return (
    <div className="group">
      <div className="flex items-center gap-2.5 mb-1">
        <TopicIcon
          path={topic.iconPath}
          color={topic.color}
          muted={isEmpty}
          size="sm"
        />
        <span
          className={`text-xs font-semibold ${isEmpty ? "text-gray-400" : "text-gray-800"}`}
        >
          {topic.label}
        </span>
        {!isEmpty && (
          <span className="text-[10px] text-gray-400">
            ({count} {count === 1 ? "item" : "itens"})
          </span>
        )}
        <span className="ml-auto flex items-baseline gap-1">
          <span
            className={`text-sm font-bold tabular-nums ${
              isEmpty ? "text-gray-300" : ""
            }`}
            style={{ color: isEmpty ? undefined : topic.color }}
          >
            {percent.toFixed(0)}%
          </span>
        </span>
      </div>
      <div className="h-2 rounded-full bg-gray-100 overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-500"
          style={{
            width: `${Math.max(percent, isEmpty ? 0 : 1)}%`,
            background: isEmpty
              ? "transparent"
              : `linear-gradient(90deg, ${topic.color}, ${topic.color}cc)`,
          }}
        />
      </div>
    </div>
  );
}

function DominantBadge({ slice }: { slice: EffortSlice }) {
  return (
    <div
      className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full text-[11px] font-semibold"
      style={{
        background: `${slice.topic.color}15`,
        color: slice.topic.color,
        border: `1px solid ${slice.topic.color}30`,
      }}
    >
      <TopicIcon path={slice.topic.iconPath} color={slice.topic.color} size="xs" filled />
      <span className="uppercase tracking-wider text-[10px]">
        Maior esforço
      </span>
      <span>·</span>
      <span>{slice.topic.label}</span>
    </div>
  );
}

/* ─────────────────────── COMPACT ─────────────────────── */

function CompactChart({ breakdown, showLegend = true }: CompactProps) {
  if (breakdown.total === 0) {
    return <EmptyState compact />;
  }

  const sortedSlices = [...breakdown.slices].sort((a, b) => b.weight - a.weight);
  const dominant = breakdown.dominant;

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3 flex-wrap">
        {dominant && dominant.weight > 0 && (
          <div className="flex items-center gap-2">
            <TopicIcon
              path={dominant.topic.iconPath}
              color={dominant.topic.color}
              size="md"
              filled
            />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
                Maior esforço
              </p>
              <p
                className="text-sm font-bold leading-tight"
                style={{ color: dominant.topic.color }}
              >
                {dominant.topic.label} · {dominant.percent.toFixed(0)}%
              </p>
            </div>
          </div>
        )}
        <div className="ml-auto text-right">
          <p className="text-[10px] uppercase tracking-wider text-gray-400 font-semibold">
            {breakdown.reportCount > 1 ? "Relatórios" : "Itens"}
          </p>
          <p className="text-sm font-bold text-gray-800 tabular-nums">
            {breakdown.reportCount > 1 ? breakdown.reportCount : breakdown.totalItems}
          </p>
        </div>
      </div>

      <StackedBar slices={sortedSlices} />

      {showLegend && (
        <div className="flex flex-wrap gap-x-3 gap-y-1.5">
          {sortedSlices
            .filter((s) => s.weight > 0)
            .map((s) => (
              <div key={s.topic.key} className="flex items-center gap-1.5">
                <span
                  className="w-2.5 h-2.5 rounded-sm shrink-0"
                  style={{ background: s.topic.color }}
                />
                <span className="text-[11px] text-gray-600">
                  {s.topic.label}{" "}
                  <span className="text-gray-400 tabular-nums">
                    {s.percent.toFixed(0)}%
                  </span>
                </span>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────── MINI ─────────────────────── */

function MiniChart({ breakdown, showPercent = true }: MiniProps) {
  if (breakdown.total === 0) {
    return (
      <div className="flex items-center gap-2">
        <div className="h-1.5 w-32 rounded-full bg-gray-100" />
        <span className="text-[10px] text-gray-400 italic">sem itens</span>
      </div>
    );
  }
  const sortedSlices = [...breakdown.slices].sort((a, b) => b.weight - a.weight);
  const dominant = breakdown.dominant;

  if (!showPercent) {
    return (
      <div className="w-full min-w-0">
        <StackedBar slices={sortedSlices} thin />
      </div>
    );
  }

  return (
    <div className="flex w-fit max-w-full items-center gap-2">
      <div className="w-28 shrink-0 sm:w-36">
        <StackedBar slices={sortedSlices} thin />
      </div>
      {dominant && (
        <div className="flex items-center gap-1 shrink-0">
          <TopicIcon
            path={dominant.topic.iconPath}
            color={dominant.topic.color}
            size="xs"
            filled
          />
          <span
            className="text-[10px] font-bold tabular-nums"
            style={{ color: dominant.topic.color }}
          >
            {dominant.percent.toFixed(0)}%
          </span>
        </div>
      )}
    </div>
  );
}

/* ─────────────────── shared subcomponents ─────────────────── */

function StackedBar({
  slices,
  thin = false,
}: {
  slices: EffortSlice[];
  thin?: boolean;
}) {
  const visible = slices.filter((s) => s.weight > 0);
  return (
    <div
      className={`relative w-full rounded-full overflow-hidden bg-gray-100 ${
        thin ? "h-1.5" : "h-2.5"
      }`}
    >
      <div className="absolute inset-0 flex">
        {visible.map((slice) => (
          <div
            key={slice.topic.key}
            className="h-full transition-all duration-500"
            style={{
              width: `${slice.percent}%`,
              background: slice.topic.color,
            }}
            title={`${slice.topic.label} · ${slice.percent.toFixed(0)}%`}
          />
        ))}
      </div>
    </div>
  );
}

function TopicIcon({
  path,
  color,
  size = "sm",
  filled = false,
  muted = false,
}: {
  path: string;
  color: string;
  size?: "xs" | "sm" | "md" | "lg";
  filled?: boolean;
  muted?: boolean;
}) {
  const dim = {
    xs: { box: "w-4 h-4", svg: "w-3 h-3" },
    sm: { box: "w-6 h-6", svg: "w-3.5 h-3.5" },
    md: { box: "w-8 h-8", svg: "w-4 h-4" },
    lg: { box: "w-10 h-10", svg: "w-5 h-5" },
  }[size];

  const effectiveColor = muted ? "#cbd5e1" : color;

  return (
    <span
      className={`${dim.box} rounded-full flex items-center justify-center shrink-0`}
      style={{
        background: filled ? effectiveColor : `${effectiveColor}1A`,
        border: filled ? "none" : `1px solid ${effectiveColor}33`,
      }}
    >
      <svg
        className={dim.svg}
        viewBox="0 0 24 24"
        fill="none"
        stroke={filled ? "#ffffff" : effectiveColor}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={path} />
      </svg>
    </span>
  );
}

function EmptyState({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`flex items-center gap-2 text-xs text-gray-400 italic ${
        compact ? "" : "py-3"
      }`}
    >
      <svg
        className="w-4 h-4"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        viewBox="0 0 24 24"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 17v-6a2 2 0 012-2h2a2 2 0 012 2v6m-6 4h6a2 2 0 002-2V5a2 2 0 00-2-2h-6a2 2 0 00-2 2v14a2 2 0 002 2z"
        />
      </svg>
      <span>Sem itens de esforço registrados</span>
    </div>
  );
}
