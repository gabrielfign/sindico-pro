"use client";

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
  compact?: boolean;
}

export default function PropertyCard({
  property,
  compact = false,
}: PropertyCardProps) {
  return (
    <Link href={`/empreendimentos/${property.id}`}>
      <div
        className={`group relative bg-white border border-bg-soft shadow-card hover:shadow-lg hover:border-apg-200/60 hover:-translate-y-0.5 transition-all duration-300 ease-apg cursor-pointer ${
          compact ? "rounded-xl p-3" : "rounded-2xl p-4"
        }`}
      >
        <div className="min-w-0">
          <h3
            className={`font-semibold text-navy group-hover:text-apg-700 transition-colors duration-300 ease-apg truncate leading-tight ${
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

          {!compact && (
            <div className="flex items-center gap-2 mt-2.5 flex-wrap">
              {property.type && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                    property.type === "Residencial"
                      ? "bg-violet-50 text-violet-700 ring-1 ring-violet-600/20"
                      : "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20"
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
