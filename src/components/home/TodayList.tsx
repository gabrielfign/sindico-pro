"use client";

import Link from "next/link";
import Eyebrow from "@/components/ui/Eyebrow";
import {
  STATUS_CONFIG,
  formatRelativeDue,
  type DemandStatus,
} from "@/lib/demand";
import { formatDateBR } from "@/lib/formatDate";

export interface TodayDemand {
  groupName: string;
  category: string;
  description: string | null;
  dueDate: string | Date;
  completedAt?: string | Date | null;
  property: { id: string; name: string; state?: string | null };
  activityId: string;
  status: DemandStatus;
}

/**
 * "Para hoje" (tela Hoje) — as demandas que pedem atenção agora
 * (vencidas + vencendo), com link para a lista completa. Dados reais
 * do feed (hotDemands). Nada mockado.
 */
export default function TodayList({
  demands,
  loading,
}: {
  demands: TodayDemand[];
  loading?: boolean;
}) {
  return (
    <section className="h-full rounded-2xl border border-bg-soft bg-white shadow-card p-3.5 md:p-4 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow tone="brand">Para hoje</Eyebrow>
          <h2 className="text-sm md:text-base font-semibold text-ink mt-0.5 leading-tight">
            O que pede atenção agora
          </h2>
        </div>
        <Link
          href="/demandas"
          className="text-xs font-semibold text-brand-600 hover:text-brand-700 shrink-0 mt-1"
        >
          Ver todas →
        </Link>
      </div>

      {loading ? (
        <div className="mt-3 space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-12 rounded-xl bg-bg-soft/50 animate-pulse" />
          ))}
        </div>
      ) : demands.length === 0 ? (
        <p className="mt-3 text-sm text-text-soft italic py-2">
          Tudo sob controle. Nenhuma demanda aguardando você hoje.
        </p>
      ) : (
        <ul className="mt-3 space-y-2">
          {demands.slice(0, 5).map((d) => {
            const cfg = STATUS_CONFIG[d.status];
            return (
              <li key={`${d.activityId}-${d.groupName}-${d.category}`}>
                <Link
                  href={`/empreendimentos/${d.property.id}`}
                  className="flex items-start gap-2.5 rounded-xl border border-bg-soft px-3 py-2.5 hover:border-brand-300 hover:shadow-card transition-all duration-300 ease-brand"
                >
                  <span
                    aria-hidden
                    className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ background: cfg.color }}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-ink truncate">
                      {d.description || d.category}
                    </span>
                    <span className="block text-xs text-text-soft truncate mt-0.5">
                      {d.property.name}
                      {d.property.state ? ` · ${d.property.state}` : ""}
                      {" · "}
                      {cfg.label.toLowerCase()} · {formatRelativeDue(d.dueDate)}
                      {" · "}
                      {formatDateBR(d.dueDate)}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
