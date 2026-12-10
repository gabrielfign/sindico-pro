"use client";

import Link from "next/link";
import Eyebrow from "@/components/ui/Eyebrow";
import { STATUS_CONFIG, sharePercent, type DemandSummary } from "@/lib/demand";

interface OpsBriefProps {
  pending: DemandSummary | null;
  loading?: boolean;
  fallback?: boolean;
  favoriteCount: number;
}

const BUCKET_HREF = {
  overdue: "/demandas?status=overdue",
  dueSoon: "/demandas?status=dueSoon",
  onTrack: "/demandas?status=onTrack",
} as const;

/**
 * Briefing operacional da home — KPIs + mini donut.
 * Cada fatia navega para a lista global filtrada de demandas abertas.
 */
export default function OpsBrief({
  pending,
  loading,
  fallback,
  favoriteCount,
}: OpsBriefProps) {
  const overdue = pending?.overdue ?? 0;
  const dueSoon = pending?.dueSoon ?? 0;
  const onTrack = pending?.onTrack ?? 0;
  const total = pending?.total ?? 0;

  const slices = [
    {
      key: "overdue" as const,
      label: "Vencidos",
      value: overdue,
      color: STATUS_CONFIG.OVERDUE.color,
    },
    {
      key: "dueSoon" as const,
      label: "Vencendo",
      value: dueSoon,
      color: STATUS_CONFIG.DUE_SOON.color,
    },
    {
      key: "onTrack" as const,
      label: "Em prazo",
      value: onTrack,
      color: STATUS_CONFIG.ON_TRACK.color,
    },
  ];

  return (
    <section className="h-full rounded-2xl border border-bg-soft bg-white shadow-card p-3.5 md:p-4 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow tone="brand">Briefing do dia</Eyebrow>
          <h2 className="text-sm md:text-base font-bold text-navy mt-0.5 leading-tight tracking-tight">
            {fallback
              ? "Pendências da operação"
              : "Pendências dos seus favoritos"}
          </h2>
          <p className="text-[11px] text-text-soft mt-0.5">
            {fallback
              ? "Sem favoritos ainda — visão de todo o portfólio"
              : `${favoriteCount} empreendimento${favoriteCount === 1 ? "" : "s"} nos favoritos`}
          </p>
        </div>
        {!loading && (
          <div className="text-right shrink-0">
            <p className="text-xl md:text-2xl font-bold tabular-nums text-navy leading-none">
              {total}
            </p>
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-text-muted mt-0.5">
              abertas
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-3 min-h-[88px] rounded-xl bg-bg-soft/50 animate-pulse" />
      ) : total === 0 ? (
        <div className="mt-3 flex items-center gap-2.5 text-xs text-text-soft italic py-2">
          <span
            className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-brand-50 text-brand-600 border border-brand-100 text-[11px]"
            aria-hidden
          >
            ✓
          </span>
          <span>Nada em risco. Operação em dia neste escopo.</span>
        </div>
      ) : (
        <div className="mt-3 flex flex-col sm:flex-row gap-3 sm:items-center">
          <MiniDonut slices={slices.filter((s) => s.value > 0)} total={total} />
          <div className="flex-1 grid grid-cols-3 gap-1.5 min-w-0">
            {slices.map((s) => {
              const pct = sharePercent(s.value, total);
              return (
                <Link
                  key={s.key}
                  href={BUCKET_HREF[s.key]}
                  className="rounded-lg px-2 py-1.5 border text-left hover:shadow-md hover:-translate-y-0.5 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                  style={{
                    background: `${s.color}0d`,
                    borderColor: `${s.color}28`,
                  }}
                  aria-label={`Ver demandas ${s.label.toLowerCase()} · ${pct}%`}
                >
                  <p
                    className="text-[9px] uppercase tracking-[0.12em] font-semibold leading-none truncate"
                    style={{ color: s.color }}
                  >
                    {s.label}
                  </p>
                  <p
                    className="text-base md:text-lg font-bold tabular-nums leading-none mt-1"
                    style={{ color: s.color }}
                  >
                    {s.value}
                  </p>
                  <p
                    className="text-[10px] tabular-nums font-semibold leading-none mt-1"
                    style={{ color: s.color, opacity: 0.75 }}
                  >
                    {pct}%
                  </p>
                </Link>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}

function MiniDonut({
  slices,
  total,
}: {
  slices: { key: string; value: number; color: string }[];
  total: number;
}) {
  const size = 72;
  const stroke = 9;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  let offset = 0;
  const gap = slices.length > 1 ? 3 : 0;
  const usable = c - gap * slices.length;

  return (
    <div
      className="relative shrink-0 mx-auto sm:mx-0"
      style={{ width: size, height: size }}
      aria-label={`${total} demandas abertas`}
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
          const len = (slice.value / total) * usable;
          const dashOffset = -offset;
          offset += len + gap;
          return (
            <circle
              key={slice.key}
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
        <span className="text-base font-bold tabular-nums text-navy leading-none">
          {total}
        </span>
      </div>
    </div>
  );
}
