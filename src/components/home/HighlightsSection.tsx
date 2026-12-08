"use client";

import Link from "next/link";
import PropertyCard from "@/components/PropertyCard";
import Eyebrow from "@/components/ui/Eyebrow";

export interface PropertyPulse {
  propertyId: string;
  overdue: number;
  dueSoon: number;
  onTrack: number;
}

export interface HighlightProperty {
  id: string;
  name: string;
  address: string;
  state: string;
  type: string;
  area: string;
  units: string;
  since: string;
  description: string;
  highlighted?: boolean;
  _count?: { logs?: number; documents?: number };
  logs?: {
    status: string;
    score: number;
    date: string;
    user: { name: string };
  }[];
}

interface HighlightsSectionProps {
  properties: HighlightProperty[];
  loading?: boolean;
  onToggleHighlight: (propertyId: string, next: boolean) => void;
}

export default function HighlightsSection({
  properties,
  loading,
  onToggleHighlight,
}: HighlightsSectionProps) {
  const highlights = properties.filter((p) => p.highlighted);

  if (loading) {
    return (
      <section>
        <Header count={null} />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 mt-2.5">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-24 rounded-xl border border-bg-soft bg-white animate-pulse"
            />
          ))}
        </div>
      </section>
    );
  }

  if (highlights.length === 0) {
    return (
      <section>
        <Header count={0} />
        <div className="mt-2.5 rounded-xl border border-dashed border-brand-200 bg-brand-50/40 px-3.5 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2.5 sm:justify-between">
          <p className="text-sm text-text-soft">
            Fixe empreendimentos com a estrela no{" "}
            <Link
              href="/empreendimentos"
              className="text-brand-700 font-medium underline-offset-2 hover:underline"
            >
              catálogo
            </Link>{" "}
            — eles viram seu briefing diário.
          </p>
          <Link
            href="/empreendimentos"
            className="shrink-0 inline-flex items-center gap-1 text-xs font-medium text-brand-700 border border-brand-200 bg-white px-2.5 py-1.5 rounded-lg hover:border-brand-300 transition-all duration-300 ease-brand"
          >
            Abrir catálogo
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section>
      <Header
        count={highlights.length}
        action={
          <Link
            href="/empreendimentos"
            className="text-xs font-medium text-brand-700 hover:text-brand-800 transition-colors duration-300 ease-brand inline-flex items-center gap-1"
          >
            Catálogo
            <span aria-hidden>→</span>
          </Link>
        }
      />
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 mt-2.5">
        {highlights.map((p) => (
          <PropertyCard
            key={p.id}
            property={p}
            highlighted
            compact
            onToggleHighlight={(next) => onToggleHighlight(p.id, next)}
          />
        ))}
      </div>
    </section>
  );
}

function Header({
  count,
  action,
}: {
  count: number | null;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-3">
      <div>
        <Eyebrow tone="brand">Meus favoritos</Eyebrow>
        <h2 className="text-base md:text-lg font-bold text-navy mt-0.5 leading-tight tracking-tight">
          Empreendimentos favoritos
          {count !== null && count > 0 ? (
            <span className="ml-2 text-sm font-semibold text-text-soft tabular-nums">
              ({count})
            </span>
          ) : null}
        </h2>
      </div>
      {action}
    </div>
  );
}
