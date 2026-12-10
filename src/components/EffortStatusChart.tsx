"use client";

import type { EffortBreakdown } from "@/lib/effort";

interface Props {
  breakdown: EffortBreakdown;
}

/**
 * Mini visão de esforço — KPIs + donut + legenda.
 */
export default function EffortStatusChart({ breakdown }: Props) {
  if (breakdown.total === 0) {
    return (
      <div className="flex items-center gap-2.5 text-xs text-text-soft italic py-3">
        <span
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-bg-soft text-text-muted border border-bg-soft"
          aria-hidden
        >
          —
        </span>
        <span>Sem dados de esforço ainda. Aparecem conforme os relatórios.</span>
      </div>
    );
  }

  const active = [...breakdown.slices]
    .filter((s) => s.weight > 0)
    .sort((a, b) => b.weight - a.weight);
  const dominant = breakdown.dominant;

  return (
    <div className="h-full flex flex-col gap-3.5">
      <div className="grid grid-cols-3 gap-1.5 shrink-0">
        <MiniStat
          label="Relatórios"
          value={breakdown.reportCount}
          accent="#141F26"
        />
        <MiniStat label="Itens" value={breakdown.totalItems} accent="#141F26" />
        <MiniStat
          label="Foco"
          value={
            dominant && dominant.weight > 0
              ? `${dominant.percent.toFixed(0)}%`
              : "—"
          }
          accent={dominant?.topic.color ?? "#8A9188"}
          sublabel={dominant?.topic.label}
        />
      </div>

      <div className="flex-1 min-h-[148px] flex flex-col">
        <DonutChart
          slices={active.map((s) => ({
            id: s.topic.key,
            label: s.topic.label,
            color: s.topic.color,
            value: s.weight,
            percent: s.percent,
          }))}
          total={breakdown.totalItems}
        />
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-0.5 shrink-0">
        {active.map((slice) => (
          <div key={slice.topic.key} className="flex items-center gap-1.5">
            <span
              className="w-2 h-2 rounded-sm shrink-0"
              style={{ background: slice.topic.color }}
            />
            <span className="text-[11px] text-text-soft">
              {slice.topic.label}{" "}
              <span className="tabular-nums text-text-muted">
                {slice.percent.toFixed(0)}%
              </span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function MiniStat({
  label,
  value,
  accent,
  sublabel,
}: {
  label: string;
  value: number | string;
  accent: string;
  sublabel?: string;
}) {
  return (
    <div
      className="rounded-lg px-2 py-1.5 text-left border"
      style={{
        background: `${accent}0d`,
        borderColor: `${accent}28`,
      }}
    >
      <p
        className="text-[9px] uppercase tracking-[0.12em] font-semibold leading-none truncate"
        style={{ color: accent }}
      >
        {label}
      </p>
      <p
        className="text-lg font-bold tabular-nums leading-none mt-1"
        style={{ color: accent }}
      >
        {value}
      </p>
      {sublabel ? (
        <p className="text-[9px] text-text-muted truncate mt-0.5">{sublabel}</p>
      ) : null}
    </div>
  );
}

function DonutChart({
  slices,
  total,
}: {
  slices: {
    id: string;
    label: string;
    color: string;
    value: number;
    percent: number;
  }[];
  total: number;
}) {
  const chartH = 112;
  const size = 88;
  const stroke = 11;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const gap = slices.length > 1 ? 3 : 0;
  const usable = c - gap * slices.length;

  return (
    <div
      className="w-full h-full rounded-xl border border-bg-soft bg-white/70 px-3 pt-3 pb-2 flex flex-col"
      aria-label="Distribuição de esforço por tema"
    >
      <div
        className="relative w-full flex-1 flex items-center justify-center min-h-[112px]"
        style={{ minHeight: chartH }}
      >
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#E7DCC3"
            strokeWidth={stroke}
          />
          {slices.map((slice) => {
            const len = (slice.percent / 100) * usable;
            const dashOffset = -offset;
            offset += len + gap;
            return (
              <circle
                key={slice.id}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={slice.color}
                strokeWidth={stroke}
                strokeDasharray={`${len} ${c - len}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="butt"
                className="transition-all duration-500 ease-brand"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className="text-xl font-bold tabular-nums text-navy leading-none">
            {total}
          </span>
        </div>
      </div>

      <div className="flex justify-around gap-2.5 mt-1.5 pt-1.5 border-t border-bg-soft shrink-0">
        {slices.map((slice) => (
          <span
            key={slice.id}
            className="flex-1 max-w-[3.5rem] text-[10px] font-semibold text-text-soft text-center truncate leading-tight"
            title={slice.label}
          >
            {slice.label}
          </span>
        ))}
      </div>
    </div>
  );
}
