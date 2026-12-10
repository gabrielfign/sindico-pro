"use client";

import Link from "next/link";
import Eyebrow from "@/components/ui/Eyebrow";
import { formatDateBR } from "@/lib/formatDate";
import {
  DOC_KIND_LABEL,
  DOC_VALIDITY_CONFIG,
  type DocKind,
} from "@/lib/propertyDocuments";

export interface DocsValidityAtRisk {
  id: string;
  title: string;
  kind: DocKind;
  status: "EXPIRED" | "DUE_SOON";
  validUntil: string;
  property: { id: string; name: string };
}

export interface DocsValiditySnapshot {
  valid: number;
  dueSoon: number;
  expired: number;
  atRisk: DocsValidityAtRisk[];
}

interface DocsValidityCardProps {
  snapshot: DocsValiditySnapshot | null;
  loading?: boolean;
  favoriteCount: number;
}

const TILES: Array<{
  key: "expired" | "dueSoon" | "valid";
  label: string;
  color: string;
}> = [
  { key: "expired", label: "Vencidos", color: "#B4432F" },
  { key: "dueSoon", label: "A vencer", color: "#d97706" },
  { key: "valid", label: "Vigentes", color: "#0f766e" },
];

/**
 * Com a página de documentos (Bloco 4), o item leva direto a ela, já
 * filtrado pelo tipo e pela validade do item — os contadores passam a
 * refletir os dados reais do banco.
 */
function docsHref(item: DocsValidityAtRisk): string {
  return `/empreendimentos/${item.property.id}/documentos?kind=${item.kind}&validity=${item.status}`;
}

export default function DocsValidityCard({
  snapshot,
  loading,
  favoriteCount,
}: DocsValidityCardProps) {
  const valid = snapshot?.valid ?? 0;
  const dueSoon = snapshot?.dueSoon ?? 0;
  const expired = snapshot?.expired ?? 0;
  const dated = valid + dueSoon + expired;
  const atRisk = snapshot?.atRisk ?? [];
  const values = { expired, dueSoon, valid };

  return (
    <section className="h-full rounded-2xl border border-bg-soft bg-white shadow-card p-3.5 md:p-4 flex flex-col">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <Eyebrow tone="brand">Vigência</Eyebrow>
          <h2 className="text-sm md:text-base font-bold text-navy mt-0.5 leading-tight tracking-tight">
            Documentos dos favoritos
          </h2>
          <p className="text-[11px] text-text-soft mt-0.5">
            {favoriteCount} empreendimento{favoriteCount === 1 ? "" : "s"} ·
            contratos e documentos
          </p>
        </div>
        {!loading && (
          <div className="text-right shrink-0">
            <p className="text-xl md:text-2xl font-bold tabular-nums text-navy leading-none">
              {dated}
            </p>
            <p className="text-[10px] uppercase tracking-[0.12em] font-semibold text-text-muted mt-0.5">
              com validade
            </p>
          </div>
        )}
      </div>

      {loading ? (
        <div className="mt-3 min-h-[88px] rounded-xl bg-bg-soft/50 animate-pulse" />
      ) : dated === 0 ? (
        <p className="mt-3 text-xs text-text-soft italic py-2">
          Nenhum contrato ou documento com validade nos favoritos.
        </p>
      ) : (
        <>
          <div className="mt-3 grid grid-cols-3 gap-1.5">
            {TILES.map((tile) => {
              const value = values[tile.key];
              return (
                <div
                  key={tile.key}
                  className="rounded-lg px-2 py-1.5 border text-left"
                  style={{
                    background: `${tile.color}0d`,
                    borderColor: `${tile.color}28`,
                  }}
                >
                  <p
                    className="text-[9px] uppercase tracking-[0.12em] font-semibold leading-none truncate"
                    style={{ color: tile.color }}
                  >
                    {tile.label}
                  </p>
                  <p
                    className="text-base md:text-lg font-bold tabular-nums leading-none mt-1"
                    style={{ color: tile.color }}
                  >
                    {value}
                  </p>
                </div>
              );
            })}
          </div>

          {atRisk.length === 0 ? (
            <p className="mt-3 flex items-center gap-2.5 text-xs text-text-soft italic">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center shrink-0 bg-brand-50 text-brand-600 border border-brand-100 text-[11px]"
                aria-hidden
              >
                ✓
              </span>
              <span>Nada vencido ou a vencer neste escopo.</span>
            </p>
          ) : (
            <ul className="mt-2.5 space-y-1 min-h-0 max-h-[7.5rem] overflow-y-auto">
              {atRisk.map((item) => {
                const cfg = DOC_VALIDITY_CONFIG[item.status];
                return (
                  <li key={item.id}>
                    <Link
                      href={docsHref(item)}
                      className="group flex items-start justify-between gap-2 rounded-lg border border-bg-soft px-2 py-1.5 hover:border-brand-200/60 hover:bg-brand-50/40 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-navy tracking-tight truncate leading-snug">
                          {item.title}
                        </p>
                        <p className="text-[10px] text-text-soft mt-0.5 truncate">
                          {item.property.name} · {DOC_KIND_LABEL[item.kind]} ·{" "}
                          {formatDateBR(item.validUntil)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-[9px] uppercase tracking-wider font-bold px-1.5 py-0.5 rounded-md ${cfg.bgClass} ${cfg.textClass}`}
                      >
                        {cfg.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
