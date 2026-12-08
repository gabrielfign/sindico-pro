"use client";

import BrandMark from "@/components/BrandMark";
import DemandList, { type DemandItem } from "@/components/DemandList";
import DemandStatusChart from "@/components/DemandStatusChart";
import EffortStatusChart from "@/components/EffortStatusChart";
import EffortVisitBlock from "@/components/reports/EffortVisitBlock";
import ManagementReportView from "@/components/ManagementReportView";
import ReportSignature from "@/components/reports/ReportSignature";
import { formatDateBR } from "@/lib/formatDate";
import { DOC_VALIDITY_CONFIG } from "@/lib/propertyDocuments";
import {
  hydrateEffortBreakdown,
  type DocumentsSharePayload,
  type EffortShareLog,
  type EffortSharePayload,
  type ManagementSharePayload,
  type PendingSharePayload,
  type ReportShareSnapshot,
  type VisitSharePayload,
} from "@/lib/reportShare";
import type { SessionUser } from "@/lib/authClient";

function exporterAsSession(
  exporter: ReportShareSnapshot["exporter"]
): SessionUser | null {
  if (!exporter?.name) return null;
  return {
    id: "",
    name: exporter.name,
    email: exporter.email || "",
    currentOrgRole: exporter.role ?? null,
    phone: exporter.phone ?? null,
    avatarUrl: exporter.avatarUrl ?? null,
    jobTitle: exporter.jobTitle ?? null,
    currentOrgId: null,
  };
}

function PendingView({
  snapshot,
  payload,
}: {
  snapshot: ReportShareSnapshot;
  payload: PendingSharePayload;
}) {
  const demands: DemandItem[] = payload.demands.map((d) => ({
    id: d.id,
    groupName: d.groupName,
    category: d.category,
    description: d.description,
    dueDate: d.dueDate,
    completedAt: d.completedAt,
    completionNote: d.completionNote,
    completedBy: d.completedBy
      ? { id: d.completedBy.id ?? "", name: d.completedBy.name }
      : null,
    source: d.source,
  }));

  return (
    <>
      <header className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-amber-700 font-bold mb-1">
              Demandas em andamento
              {payload.scope === "month"
                ? ` · ${snapshot.periodLabel}`
                : " · Geral"}
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-navy tracking-tight">
              {snapshot.property.name}
            </h1>
            {snapshot.property.address && (
              <p className="text-text-soft text-sm mt-1">
                {snapshot.property.address}
              </p>
            )}
          </div>
          <BrandMark />
        </div>
        <div className="mt-6 pt-6 border-t border-bg-soft">
          <DemandStatusChart summary={payload.boardSummary} />
        </div>
      </header>

      <section className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8">
        <DemandList
          items={demands}
          readonly
          emptyLabel={
            payload.scope === "month"
              ? `Nenhuma demanda em andamento com vencimento em ${snapshot.periodLabel}.`
              : "Nenhuma demanda em andamento. Tudo em dia."
          }
        />
      </section>
    </>
  );
}

function EffortView({
  snapshot,
  payload,
}: {
  snapshot: ReportShareSnapshot;
  payload: EffortSharePayload;
}) {
  const breakdown = hydrateEffortBreakdown(payload.effort);

  return (
    <>
      <header className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-brand-700 font-bold mb-1">
              Relatório de esforço · {snapshot.periodLabel}
            </p>
            <h1 className="text-2xl md:text-3xl font-bold text-navy tracking-tight">
              {snapshot.property.name}
            </h1>
            {snapshot.property.address && (
              <p className="text-text-soft text-sm mt-1">
                {snapshot.property.address}
              </p>
            )}
          </div>
          <BrandMark />
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
          <StatCard label="Visitas no período" value={payload.stats.count} />
          <StatCard label="Acompanhamentos" value={payload.stats.followUps} />
          <StatCard label="Reuniões" value={payload.stats.meetings} />
          <StatCard label="Itens registrados" value={payload.stats.items} />
        </div>
      </header>

      <section className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8 mb-6">
        <div className="mb-4">
          <h3 className="text-sm font-bold text-navy">
            {payload.scope === "all"
              ? "Distribuição de esforço no período"
              : "Distribuição de esforço no mês"}
          </h3>
          <p className="text-xs text-text-soft mt-0.5">
            {payload.logs.length > 0
              ? `Pesos consolidados de ${payload.logs.length} ${
                  payload.logs.length === 1 ? "relatório" : "relatórios"
                } · ${snapshot.periodLabel}`
              : "Nenhum relatório encontrado neste período."}
          </p>
        </div>
        <EffortStatusChart breakdown={breakdown} />
      </section>

      <section className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8">
        <h2 className="text-base font-bold text-navy mb-4">
          Visitas do período
          <span className="text-text-soft font-normal ml-2 text-sm">
            ({payload.logs.length})
          </span>
        </h2>
        {payload.logs.length === 0 ? (
          <p className="text-sm text-text-soft italic py-6 text-center">
            Nenhuma visita registrada em {snapshot.periodLabel}.
          </p>
        ) : (
          <ul className="divide-y divide-bg-soft">
            {payload.logs.map((log: EffortShareLog) => (
              <EffortVisitBlock
                key={log.id}
                log={{
                  id: log.id,
                  date: log.date,
                  summary: log.summary,
                  agendaType: log.agendaType,
                  meetingType: log.meetingType,
                  userName: log.userName,
                  agendaItems: log.agendaItems,
                  media: log.media,
                }}
              />
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function VisitView({
  snapshot,
  payload,
}: {
  snapshot: ReportShareSnapshot;
  payload: VisitSharePayload;
}) {
  return (
    <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8">
      <div className="flex items-start justify-between gap-4 flex-wrap mb-6">
        <div>
          <p className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
            {payload.agendaTypeLabel}
          </p>
          <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
            {snapshot.property.name}
          </h1>
          <p className="text-sm text-text-soft mt-1">{payload.visitDateLabel}</p>
          {payload.title?.trim() && (
            <p className="text-base font-semibold text-graphite mt-3">
              {payload.title.trim()}
            </p>
          )}
        </div>
        <BrandMark />
      </div>

      {payload.summary.trim() && (
        <section className="mb-6">
          <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-2">
            Resumo
          </h2>
          <p className="text-sm text-text whitespace-pre-wrap leading-relaxed">
            {payload.summary.trim()}
          </p>
        </section>
      )}

      {payload.items.length > 0 && (
        <section className="mb-6">
          <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-3">
            Itens ({payload.items.length})
          </h2>
          <ul className="space-y-3">
            {payload.items.map((item, i) => (
              <li
                key={`${item.category}-${i}`}
                className="rounded-xl border border-bg-soft px-4 py-3"
              >
                <p className="text-sm font-semibold text-navy">
                  {item.category}
                  {item.dueDate && (
                    <span className="ml-2 text-xs font-medium text-text-soft">
                      · prazo {formatDateBR(item.dueDate)}
                    </span>
                  )}
                </p>
                {item.description.trim() && (
                  <p className="text-sm text-text mt-1 whitespace-pre-wrap">
                    {item.description.trim()}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {payload.photos.length > 0 && (
        <section className="mb-2">
          <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-3">
            Evidências fotográficas ({payload.photos.length})
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {payload.photos.map((file, index) => (
              <figure
                key={`${file.url}-${index}`}
                className="rounded-xl overflow-hidden border border-bg-soft"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={file.url}
                  alt={file.name || `Foto ${index + 1}`}
                  className="w-full max-h-64 object-contain bg-bg-soft"
                />
                {file.name && (
                  <figcaption className="text-[10px] text-text-soft px-2 py-1 truncate">
                    {file.name}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function DocumentsView({
  snapshot,
  payload,
}: {
  snapshot: ReportShareSnapshot;
  payload: DocumentsSharePayload;
}) {
  const kindLabel = payload.kind === "contract" ? "Contratos" : "Documentos";

  return (
    <>
      <header className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8 mb-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
              Índice de {kindLabel}
            </p>
            <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
              {snapshot.property.name}
            </h1>
          </div>
          <BrandMark />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-6">
          <StatCard label="Todos" value={payload.counts.total} />
          <StatCard label="Vigentes" value={payload.counts.valid} />
          <StatCard label="A vencer" value={payload.counts.dueSoon} />
          <StatCard label="Vencidos" value={payload.counts.expired} />
        </div>
      </header>

      <section className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 md:p-8">
        <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-3">
          Lista completa ({payload.items.length})
        </h2>
        {payload.items.length === 0 ? (
          <p className="text-sm text-text-soft italic">
            Nenhum {payload.kind === "contract" ? "contrato" : "documento"}{" "}
            cadastrado.
          </p>
        ) : (
          <ul className="divide-y divide-bg-soft border border-bg-soft rounded-xl overflow-hidden">
            {payload.items.map((doc) => {
              const cfg = DOC_VALIDITY_CONFIG[doc.status];
              return (
                <li
                  key={doc.id}
                  className="px-4 py-3 bg-white flex items-start justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-navy">{doc.title}</p>
                    {doc.notes && (
                      <p className="text-xs text-text-soft mt-0.5 line-clamp-2">
                        {doc.notes}
                      </p>
                    )}
                    <p className="text-[11px] text-text-soft mt-1">
                      {doc.validUntil
                        ? `Validade ${formatDateBR(doc.validUntil)}`
                        : "Sem data de validade"}
                      {doc.fileName ? ` · ${doc.fileName}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ${cfg.bgClass} ${cfg.textClass}`}
                  >
                    {doc.statusLabel || cfg.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </>
  );
}

function ManagementView({
  snapshot,
  payload,
}: {
  snapshot: ReportShareSnapshot;
  payload: ManagementSharePayload;
}) {
  return (
    <ManagementReportView
      propertyName={snapshot.property.name}
      data={payload.data}
      monthLabel={snapshot.periodLabel}
    />
  );
}

function StatCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-xl border border-bg-soft bg-bg-soft/40 px-4 py-3">
      <p className="text-[10px] uppercase tracking-wider font-semibold text-text-soft">
        {label}
      </p>
      <p className="text-2xl font-bold tabular-nums text-navy mt-0.5">{value}</p>
    </div>
  );
}

/**
 * Renderização read-only do snapshot de relatório compartilhado.
 */
export default function SharedReportView({
  snapshot,
  expiresAt,
}: {
  snapshot: ReportShareSnapshot;
  expiresAt?: string;
}) {
  const user = exporterAsSession(snapshot.exporter);
  const generatedAt = snapshot.createdAt
    ? new Date(snapshot.createdAt)
    : undefined;

  return (
    <div className="min-h-screen bg-bg">
      <div className="border-b border-bg-soft bg-white/90 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandMark size="sm" />
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brand-600">
                Relatório compartilhado
              </p>
              <p className="text-sm font-semibold text-navy truncate">
                {snapshot.reportTitle}
              </p>
            </div>
          </div>
          {expiresAt && (
            <p className="text-[11px] text-text-soft shrink-0 tabular-nums">
              Válido até{" "}
              {new Intl.DateTimeFormat("pt-BR", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              }).format(new Date(expiresAt))}
            </p>
          )}
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {snapshot.type === "pending" && (
          <PendingView
            snapshot={snapshot}
            payload={snapshot.payload as PendingSharePayload}
          />
        )}
        {snapshot.type === "effort" && (
          <EffortView
            snapshot={snapshot}
            payload={snapshot.payload as EffortSharePayload}
          />
        )}
        {snapshot.type === "visit" && (
          <VisitView
            snapshot={snapshot}
            payload={snapshot.payload as VisitSharePayload}
          />
        )}
        {snapshot.type === "documents" && (
          <DocumentsView
            snapshot={snapshot}
            payload={snapshot.payload as DocumentsSharePayload}
          />
        )}
        {snapshot.type === "management" && (
          <ManagementView
            snapshot={snapshot}
            payload={snapshot.payload as ManagementSharePayload}
          />
        )}

        <ReportSignature
          user={user}
          reportTitle={snapshot.reportTitle}
          reportSubtitle={`${snapshot.property.name} · ${snapshot.periodLabel}`}
          generatedAt={generatedAt}
          variant="print"
        />

        <p className="mt-6 text-center text-[11px] text-text-soft">
          Visualização somente leitura · Sindico Pro
        </p>
      </main>
    </div>
  );
}
