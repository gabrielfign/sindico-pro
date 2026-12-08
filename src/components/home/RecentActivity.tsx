"use client";

import Link from "next/link";
import Eyebrow from "@/components/ui/Eyebrow";

interface ActivityItem {
  id: string;
  propertyId: string;
  propertyName: string;
  title: string;
  status: string;
  date: string;
  userName: string;
}

interface RecentActivityProps {
  activities: ActivityItem[];
  loading?: boolean;
}

function formatDateBR(raw: string): string {
  const d = new Date(raw);
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
}

const STATUS_COLORS: Record<string, string> = {
  Satisfatório: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Atenção: "bg-amber-50 text-amber-700 border-amber-200",
  Crítico: "bg-red-50 text-red-700 border-red-200",
  Rascunho: "bg-slate-50 text-slate-600 border-slate-200",
};

export default function RecentActivity({
  activities,
  loading,
}: RecentActivityProps) {
  if (loading) {
    return (
      <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4">
        <Eyebrow tone="brand">Atividade recente</Eyebrow>
        <div className="mt-3 space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-12 rounded-lg bg-bg-soft/50 animate-pulse" />
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4">
      <div className="flex items-center justify-between">
        <Eyebrow tone="brand">Atividade recente</Eyebrow>
        <Link
          href="/empreendimentos"
          className="text-xs font-medium text-brand-700 hover:text-brand-800 transition-colors duration-300 ease-brand"
        >
          Ver tudo →
        </Link>
      </div>

      {activities.length === 0 ? (
        <p className="mt-4 text-sm text-text-soft italic">
          Nenhuma atividade registrada ainda.
        </p>
      ) : (
        <ul className="mt-3 space-y-1.5">
          {activities.slice(0, 6).map((act) => (
            <li key={act.id}>
              <Link
                href={`/empreendimentos/${act.propertyId}`}
                className="flex items-center gap-3 rounded-lg border border-bg-soft px-3 py-2 hover:border-brand-200/60 hover:bg-brand-50/30 transition-all duration-300 ease-brand"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-navy truncate">
                    {act.propertyName}
                  </p>
                  <p className="text-[11px] text-text-soft truncate">
                    {act.title || "Relatório"} · {act.userName.split(" ")[0]}
                  </p>
                </div>
                <div className="shrink-0 flex items-center gap-2">
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                      STATUS_COLORS[act.status] ||
                      "bg-bg-soft text-text-soft border-bg-soft"
                    }`}
                  >
                    {act.status}
                  </span>
                  <span className="text-[11px] tabular-nums text-text-muted">
                    {formatDateBR(act.date)}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
