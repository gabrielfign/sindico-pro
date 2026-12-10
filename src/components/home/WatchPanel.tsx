"use client";

import Link from "next/link";
import Eyebrow from "@/components/ui/Eyebrow";

/**
 * "De olho" (tela Hoje) — o resumo do dia em três linhas, tudo dado
 * real: demandas vencidas, próxima visita de hoje e imóveis em dia.
 */
export default function WatchPanel({
  overdue,
  todayVisit,
  propertiesOnTrack,
  propertiesTotal,
  loading,
}: {
  overdue: number;
  todayVisit: { propertyName: string; title: string } | null;
  propertiesOnTrack: number;
  propertiesTotal: number;
  loading?: boolean;
}) {
  return (
    <section className="h-full rounded-2xl border border-bg-soft bg-white shadow-card p-3.5 md:p-4 flex flex-col">
      <Eyebrow tone="brand">De olho</Eyebrow>
      <h2 className="text-sm md:text-base font-semibold text-ink mt-0.5 leading-tight">
        O dia em três linhas
      </h2>

      {loading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-10 rounded-xl bg-bg-soft/50 animate-pulse" />
          ))}
        </div>
      ) : (
        <ul className="mt-3 space-y-2.5 text-sm">
          <li className="flex items-center justify-between gap-2">
            <span className="text-text-soft">Demandas vencidas</span>
            <Link
              href="/demandas?status=overdue"
              className={`font-bold tabular-nums ${
                overdue > 0 ? "text-clay" : "text-moss"
              } hover:underline`}
            >
              {overdue === 0 ? "nenhuma" : overdue}
            </Link>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-text-soft shrink-0">Visita de hoje</span>
            <span className="font-semibold text-ink text-right truncate">
              {todayVisit
                ? `${todayVisit.propertyName} — ${todayVisit.title}`
                : "Nenhuma visita registrada hoje"}
            </span>
          </li>
          <li className="flex items-center justify-between gap-2">
            <span className="text-text-soft">Imóveis em dia</span>
            <span className="font-bold tabular-nums text-ink">
              {propertiesTotal === 0
                ? "—"
                : `${propertiesOnTrack} de ${propertiesTotal}`}
            </span>
          </li>
        </ul>
      )}

      <p className="text-[11px] text-text-soft mt-3 pt-3 border-t border-bg-soft">
        {overdue > 0
          ? "Recomendamos começar pelas vencidas."
          : "Operação em dia neste escopo."}
      </p>
    </section>
  );
}
