"use client";

import { useState } from "react";
import Link from "next/link";

interface PropertyCardProps {
  property: {
    id: string;
    name: string;
    address: string;
    state?: string;
    type?: string;
    units?: string;
    since?: string;
    _count?: {
      logs?: number;
      documents?: number;
    };
  };
  /** Demandas vencidas do imóvel (feed) — linha de status do card. */
  overdue?: number;
  compact?: boolean;
  highlighted?: boolean;
  onToggleHighlight?: (next: boolean) => void | Promise<void>;
}

export default function PropertyCard({
  property,
  overdue,
  compact = false,
  highlighted = false,
  onToggleHighlight,
}: PropertyCardProps) {
  const [busy, setBusy] = useState(false);

  const handleStarClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!onToggleHighlight || busy) return;
    setBusy(true);
    try {
      await onToggleHighlight(!highlighted);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Link href={`/empreendimentos/${property.id}`}>
      <div
        className={`group relative bg-white border border-bg-soft shadow-card hover:shadow-lg hover:border-brand-200/60 hover:-translate-y-0.5 transition-all duration-300 ease-brand cursor-pointer ${
          compact ? "rounded-xl p-3" : "rounded-2xl p-4"
        }`}
      >
        {onToggleHighlight && (
          <button
            type="button"
            onClick={handleStarClick}
            disabled={busy}
            aria-pressed={highlighted}
            aria-label={
              highlighted
                ? `Remover ${property.name} dos favoritos`
                : `Favoritar ${property.name}`
            }
            className={`absolute top-2.5 right-2.5 z-10 w-7 h-7 rounded-full flex items-center justify-center border transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:opacity-60 ${
              highlighted
                ? "bg-gold-soft border-gold/40 text-gold"
                : "bg-white border-bg-soft text-text-muted hover:text-gold hover:border-gold/40"
            }`}
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill={highlighted ? "currentColor" : "none"}
              stroke="currentColor"
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9 2.9-6z" />
            </svg>
          </button>
        )}
        <div className={`min-w-0 ${onToggleHighlight ? "pr-8" : ""}`}>
          <h3
            className={`font-semibold text-navy group-hover:text-brand-700 transition-colors duration-300 ease-brand truncate leading-tight ${
              compact ? "text-sm" : "text-[15px]"
            }`}
          >
            {property.name}
          </h3>
          <p
            className={`text-text-soft mt-0.5 truncate ${
              compact ? "text-xs" : "text-[13px]"
            }`}
          >
            {property.address}
          </p>

          {/* Linha de status — antes dos números (proposta): em dia ou vencidas. */}
          {!compact && overdue !== undefined && (
            <p
              className={`text-xs font-semibold mt-2 ${
                overdue > 0 ? "text-clay" : "text-moss"
              }`}
            >
              {overdue > 0
                ? `${overdue} vencida${overdue !== 1 ? "s" : ""} — pedindo atenção`
                : "✓ em dia esta semana"}
            </p>
          )}

          {!compact && (
            <div className="flex items-center gap-2 mt-2.5 flex-wrap">
              {property.type && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    property.type === "Residencial"
                      ? "bg-moss-soft text-moss ring-1 ring-moss/20"
                      : "bg-brand-50 text-brand-700 ring-1 ring-brand-500/20"
                  }`}
                >
                  {property.type}
                </span>
              )}
              {property.state && (
                <span className="text-[10px] font-semibold text-text-muted bg-bg-soft px-2 py-0.5 rounded-full">
                  {property.state}
                </span>
              )}
              {property.since && (
                <span className="text-[10px] font-medium text-text-muted">
                  Desde {property.since}
                </span>
              )}
            </div>
          )}
        </div>

        <div
          className={`border-t border-bg-soft flex items-center gap-3 text-text-muted ${
            compact ? "mt-2 pt-2 text-[10px]" : "mt-3 pt-3 text-[11px]"
          }`}
        >
          {property._count?.logs !== undefined && (
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              {property._count.logs} relatório{property._count.logs !== 1 ? "s" : ""}
            </span>
          )}
          {property._count?.documents !== undefined && (
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              {property._count.documents} doc{property._count.documents !== 1 ? "s" : ""}
            </span>
          )}
          {!property._count?.logs && !property._count?.documents && (
            <span className="italic text-[10px]">Sem registros</span>
          )}
        </div>
      </div>
    </Link>
  );
}
