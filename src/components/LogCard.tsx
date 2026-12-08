"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import EffortChart from "./EffortChart";
import { STATUS_CONFIG, getDemandStatus } from "@/lib/demand";
import { computeEffort } from "@/lib/effort";
import { formatDateBR, formatDateTimeBR } from "@/lib/formatDate";
import {
  formatDraftSavedAt,
  type DraftIndexEntry,
} from "@/lib/reportDraft";

export interface LogCardAgendaItem {
  id: string;
  groupName: string;
  category: string;
  description: string;
  dueDate?: string | null;
  completedAt?: string | null;
  completionNote?: string | null;
  completedBy?: { id: string; name: string } | null;
}

export interface LogCardLog {
  id: string;
  date: string;
  title?: string;
  summary: string;
  agendaType?: string;
  meetingType?: string;
  user: { name: string };
  updatedAt?: string | null;
  updatedBy?: { id: string; name: string } | null;
  agendaItems?: LogCardAgendaItem[];
  media?: { id: string; url: string; type: string; name: string }[];
}

interface LogCardProps {
  log: LogCardLog;
  /** Botões ao lado da data (ex.: Excluir) — use stopPropagation nos cliques. */
  headerActions?: ReactNode;
}

export default function LogCard({ log, headerActions }: LogCardProps) {
  const effort = computeEffort(log);
  const dominant = effort.dominant;

  const agenda = log.agendaItems || [];
  const withDeadline = agenda.filter((i) => i.dueDate || i.completedAt);
  let overdue = 0;
  let dueSoon = 0;
  let onTrack = 0;
  let done = 0;
  for (const item of withDeadline) {
    const s = getDemandStatus(item);
    if (s === "OVERDUE") overdue++;
    else if (s === "DUE_SOON") dueSoon++;
    else if (s === "ON_TRACK") onTrack++;
    else if (s === "DONE") done++;
  }
  const openCount = overdue + dueSoon + onTrack;
  const mediaCount = log.media?.length || 0;

  const updaterName = log.updatedBy?.name || log.user.name;
  const updatedLabel = log.updatedAt
    ? `Atualizado por ${updaterName} em ${formatDateTimeBR(log.updatedAt)}`
    : `Criado por ${log.user.name}`;

  return (
    <div className="bg-white rounded-2xl border border-bg-soft p-5 shadow-card hover:shadow-card-lg hover:border-brand-200/60 transition-all duration-300 ease-brand group">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {log.agendaType === "acompanhamento" && (
              <span className="inline-flex items-center gap-1 text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full font-medium">
                Acompanhamento
              </span>
            )}
            {log.agendaType === "reuniao" && (
              <span className="inline-flex items-center gap-1 text-xs bg-brand-50 text-brand-700 px-2 py-0.5 rounded-full font-medium">
                Reunião{log.meetingType ? ` · ${log.meetingType}` : ""}
              </span>
            )}
            {dominant && dominant.weight > 0 && (
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: `${dominant.topic.color}15`,
                  color: dominant.topic.color,
                  border: `1px solid ${dominant.topic.color}30`,
                }}
              >
                Maior esforço · {dominant.topic.label}
              </span>
            )}
          </div>

          {log.title && (
            <h3 className="mt-3 text-base font-semibold text-text leading-tight group-hover:text-brand-700 transition-colors duration-200 ease-out">
              {log.title}
            </h3>
          )}
          <p
            className={`${log.title ? "mt-1" : "mt-3"} text-text-soft text-sm leading-relaxed line-clamp-2`}
          >
            {log.summary}
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {openCount > 0 && (
              <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-bg-soft text-graphite">
                {openCount} em aberto
              </span>
            )}
            {overdue > 0 && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${STATUS_CONFIG.OVERDUE.bgClass} ${STATUS_CONFIG.OVERDUE.textClass}`}
              >
                {overdue} atrasada{overdue > 1 ? "s" : ""}
              </span>
            )}
            {dueSoon > 0 && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${STATUS_CONFIG.DUE_SOON.bgClass} ${STATUS_CONFIG.DUE_SOON.textClass}`}
              >
                {dueSoon} vencendo
              </span>
            )}
            {done > 0 && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${STATUS_CONFIG.DONE.bgClass} ${STATUS_CONFIG.DONE.textClass}`}
              >
                {done} feita{done > 1 ? "s" : ""}
              </span>
            )}
            {mediaCount > 0 && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-bg-soft text-text-muted">
                {mediaCount} anexo{mediaCount > 1 ? "s" : ""}
              </span>
            )}
            {withDeadline.length === 0 &&
              agenda.length === 0 &&
              mediaCount === 0 && (
                <span className="text-[11px] text-text-muted italic">
                  Sem demandas registradas
                </span>
              )}
          </div>

          {effort.total > 0 && (
            <div className="mt-3">
              <EffortChart breakdown={effort} variant="mini" />
            </div>
          )}

          <p className="mt-3 text-[11px] font-semibold text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-out">
            Abrir relatório →
          </p>
        </div>

        <div className="shrink-0 flex flex-col items-end gap-1 text-right min-w-0 max-w-[min(100%,14rem)] sm:max-w-none">
          <div className="flex flex-wrap items-center justify-end gap-x-2 gap-y-1 w-full">
            <span className="text-sm font-medium text-text tabular-nums whitespace-nowrap">
              {formatDateBR(log.date)}
            </span>
            {headerActions ? (
              <div
                className="flex flex-wrap items-center justify-end gap-1.5 shrink-0"
                onClick={(e) => e.stopPropagation()}
              >
                {headerActions}
              </div>
            ) : null}
          </div>
          <div className="text-[11px] text-text-muted w-full leading-snug">
            {updatedLabel}
          </div>
        </div>
      </div>
    </div>
  );
}

export function DraftReportRow({
  draft,
  propertyId,
}: {
  draft: DraftIndexEntry;
  propertyId: string;
}) {
  const title = draft.title?.trim() || "Sem título";
  const savedAt = formatDraftSavedAt(draft.updatedAt);

  return (
    <Link
      href={`/empreendimentos/${propertyId}/novo-relatorio?draft=${draft.draftId}`}
      className="block scroll-mt-24 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg rounded-2xl"
    >
      <div className="bg-brand-50/40 rounded-2xl border border-dashed border-brand-200 p-5 shadow-card hover:shadow-lg hover:border-brand-300 hover:bg-brand-50/70 transition-all duration-300 ease-brand group">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="inline-flex items-center text-[11px] font-semibold tracking-[0.14em] uppercase bg-brand-100 text-brand-700 px-2 py-0.5 rounded-md">
                Rascunho
              </span>
              {draft.agendaHint && (
                <span className="inline-flex items-center text-xs bg-white text-brand-700 px-2 py-0.5 rounded-full font-medium border border-brand-100">
                  {draft.agendaHint}
                </span>
              )}
            </div>
            <h3 className="mt-3 text-base font-semibold text-navy leading-tight group-hover:text-brand-700 transition-colors duration-200 ease-out truncate">
              {title}
            </h3>
            <p className="mt-3 text-[11px] font-semibold text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity duration-200 ease-out">
              Retomar →
            </p>
          </div>
          <div className="shrink-0 flex flex-col items-end gap-1 text-right">
            <span className="text-sm font-medium text-text tabular-nums whitespace-nowrap">
              {savedAt}
            </span>
            <span className="text-[11px] text-text-muted">Não publicado</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
