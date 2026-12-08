"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Eyebrow from "@/components/ui/Eyebrow";
import { formatDateBR } from "@/lib/formatDate";
import {
  formatDraftSavedAt,
  listDrafts,
  type DraftIndexEntry,
} from "@/lib/reportDraft";

/**
 * Rascunhos de relatório salvos no navegador (lib reportDraft.ts).
 * Sem rascunhos, o card fica vazio — nunca dados mockados.
 * O "Retomar" abre a página de novo relatório com o rascunho (?draft=).
 */
export default function DraftsCard() {
  const [drafts, setDrafts] = useState<DraftIndexEntry[]>([]);

  useEffect(() => {
    setDrafts(listDrafts());
  }, []);

  if (drafts.length === 0) {
    return (
      <div className="h-full rounded-2xl border border-dashed border-bg-soft bg-bg-soft/30 px-3 py-3 flex flex-col justify-center">
        <Eyebrow tone="muted">Rascunhos</Eyebrow>
        <p className="text-sm font-semibold text-navy leading-snug mt-1">
          Nenhum rascunho aberto. Inicie um relatório e salve para retomar depois.
        </p>
        <Link
          href="/empreendimentos"
          className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800 transition-colors duration-300 ease-brand"
        >
          Ir ao catálogo
          <span aria-hidden>→</span>
        </Link>
      </div>
    );
  }

  const countLabel =
    drafts.length === 1
      ? "1 rascunho aberto"
      : `${drafts.length} rascunhos abertos`;

  return (
    <div className="h-full rounded-2xl border border-bg-soft bg-white px-3 py-3 shadow-card flex flex-col">
      <Eyebrow tone="brand">{countLabel}</Eyebrow>
      <ul className="mt-1.5 space-y-1 max-h-[9.5rem] overflow-y-auto min-h-0">
        {drafts.map((draft) => (
          <li key={draft.draftId}>
            <Link
              href={`/empreendimentos/${draft.propertyId}/novo-relatorio?draft=${draft.draftId}`}
              className="group flex items-start justify-between gap-2 rounded-lg border border-bg-soft px-2 py-1.5 hover:border-brand-200/60 hover:bg-brand-50/40 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-navy tracking-tight truncate leading-snug">
                  {draft.title?.trim() || draft.propertyName}
                </p>
                <p className="text-[10px] text-text-soft mt-0.5 truncate">
                  {[
                    draft.title?.trim() ? draft.propertyName : null,
                    draft.agendaHint,
                    draft.visitDate
                      ? formatDateBR(draft.visitDate, "")
                      : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
              </div>
              <span className="shrink-0 inline-flex flex-col items-end gap-0.5 pt-0.5">
                <span className="inline-flex items-center gap-0.5 text-[11px] font-medium text-brand-700 group-hover:text-brand-800">
                  Retomar
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="12"
                    height="12"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden
                    className="transition-transform duration-300 ease-brand group-hover:translate-x-0.5"
                  >
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </span>
                <span className="text-[10px] text-text-soft tabular-nums">
                  Atualizado {formatDraftSavedAt(draft.updatedAt)}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
