"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import EffortStatusChart from "@/components/EffortStatusChart";
import ReportSignature from "@/components/reports/ReportSignature";
import EffortVisitBlock from "@/components/reports/EffortVisitBlock";
import BrandMark from "@/components/BrandMark";
import PrepareReportEmailModal, {
  type ReportShareContext,
} from "@/components/PrepareReportEmailModal";
import Button from "@/components/ui/Button";
import { apiFetch, getSessionUser, SessionUser } from "@/lib/authClient";
import {
  aggregateEffort,
  formatMonthLabel,
  logMonthKey,
} from "@/lib/effort";
import { buildEffortReportEmail } from "@/lib/reportEmail";
import {
  exporterFromSession,
  serializeEffortBreakdown,
} from "@/lib/reportShare";
import {
  BRAND_REPORT_TYPES,
  printAsBrandPdf,
} from "@/lib/exportFileName";

interface AgendaItem {
  id: string;
  groupName: string;
  category: string;
  description: string;
  dueDate?: string | null;
  completedAt?: string | null;
}

interface Log {
  id: string;
  date: string;
  title?: string;
  summary: string;
  agendaType: string;
  meetingType: string;
  user: { name: string };
  agendaItems: AgendaItem[];
  media: { id: string; url: string; type: string; name: string }[];
}

interface PropertyData {
  id: string;
  name: string;
  address: string;
  state: string;
  type: string;
  description: string;
  logs: Log[];
}

function currentMonthKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function MonthlySummaryPageInner() {
  const router = useRouter();
  const params = useParams();
  const search = useSearchParams();
  const monthParam = search.get("month");
  const initialScope: "month" | "all" =
    monthParam === "all" ? "all" : "month";
  const initialMonth =
    monthParam && monthParam !== "all" ? monthParam : currentMonthKey();

  const [property, setProperty] = useState<PropertyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [monthKey, setMonthKey] = useState<string>(initialMonth);
  const [scope, setScope] = useState<"month" | "all">(initialScope);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

  useEffect(() => {
    const session = getSessionUser();
    if (!session) {
      router.push("/login");
      return;
    }
    setSessionUser(session);
    apiFetch(`/api/properties/${params.id}`)
      .then((res) => {
        if (!res.ok) throw new Error("not found");
        return res.json();
      })
      .then((data) => {
        setProperty(data);
        setLoading(false);
      })
      .catch(() => {
        router.push("/dashboard");
      });
  }, [params.id, router]);

  const availableMonths = useMemo(() => {
    if (!property) return [] as string[];
    const set = new Set<string>();
    for (const log of property.logs) {
      set.add(logMonthKey(log.date));
    }
    return Array.from(set).sort().reverse();
  }, [property]);

  const monthLogs = useMemo(() => {
    if (!property) return [] as Log[];
    if (scope === "all") return property.logs;
    return property.logs.filter((l) => logMonthKey(l.date) === monthKey);
  }, [property, monthKey, scope]);

  const monthEffort = useMemo(() => aggregateEffort(monthLogs), [monthLogs]);

  const stats = useMemo(() => {
    return {
      count: monthLogs.length,
      meetings: monthLogs.filter((l) => l.agendaType === "reuniao").length,
      followUps: monthLogs.filter((l) => l.agendaType === "acompanhamento").length,
      items: monthEffort.totalItems,
    };
  }, [monthLogs, monthEffort]);

  const syncUrl = (nextScope: "month" | "all", nextMonth: string) => {
    const url = new URL(window.location.href);
    url.searchParams.set("month", nextScope === "all" ? "all" : nextMonth);
    window.history.replaceState({}, "", url.toString());
  };

  const updateMonth = (next: string) => {
    setMonthKey(next);
    setScope("month");
    syncUrl("month", next);
  };

  const updateScope = (next: "month" | "all") => {
    setScope(next);
    syncUrl(next, monthKey);
  };

  const periodLabel =
    scope === "all" ? "Todos os meses" : formatMonthLabel(monthKey);

  const buildEffortEmail = useCallback(
    () =>
      buildEffortReportEmail({
        propertyName: property?.name || "",
        periodLabel,
        effort: monthEffort,
        visitCount: stats.count,
        meetingCount: stats.meetings,
        followUpCount: stats.followUps,
        senderName: sessionUser?.name || "",
      }),
    [
      property?.name,
      periodLabel,
      monthEffort,
      stats.count,
      stats.meetings,
      stats.followUps,
      sessionUser?.name,
    ]
  );

  const buildEffortSnapshot = useCallback(() => {
    if (!property) {
      throw new Error("Empreendimento não carregado.");
    }
    return {
      version: 1 as const,
      type: "effort" as const,
      createdAt: new Date().toISOString(),
      property: {
        id: property.id,
        name: property.name,
        address: property.address,
      },
      periodLabel,
      reportTitle: "Relatório de esforço",
      exporter: exporterFromSession(sessionUser),
      payload: {
        scope,
        monthKey: scope === "month" ? monthKey : null,
        stats,
        effort: serializeEffortBreakdown(monthEffort),
        logs: monthLogs.map((log) => ({
          id: log.id,
          date: log.date,
          summary: log.summary,
          agendaType: log.agendaType,
          meetingType: log.meetingType,
          userName: log.user.name,
          agendaItems: log.agendaItems.map((a) => ({
            id: a.id,
            groupName: a.groupName,
            category: a.category,
            description: a.description,
            dueDate: a.dueDate ?? null,
            completedAt: a.completedAt ?? null,
          })),
          media: (log.media || []).map((m) => ({
            id: m.id,
            url: m.url,
            type: m.type,
            name: m.name,
          })),
        })),
      },
    };
  }, [
    property,
    periodLabel,
    sessionUser,
    scope,
    monthKey,
    stats,
    monthEffort,
    monthLogs,
  ]);

  const effortShareContext = useMemo<ReportShareContext>(
    () => ({
      reportType: "effort",
      filters: {
        scope,
        monthKey: scope === "month" ? monthKey : null,
      },
      buildSnapshot: buildEffortSnapshot,
    }),
    [scope, monthKey, buildEffortSnapshot]
  );

  if (loading || !property) {
    return (
      <div className="min-h-screen bg-bg">
        <Navbar />
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-200 rounded w-1/3" />
            <div className="h-4 bg-gray-100 rounded w-1/2" />
            <div className="h-32 bg-gray-100 rounded-2xl" />
          </div>
        </main>
      </div>
    );
  }

  const monthLabelText = periodLabel;

  return (
    <div className="min-h-screen bg-bg">
      <div className="no-print">
        <Navbar />
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print-sheet">
        {/* Toolbar — single row on desktop (matches Pendências); wrap only on small screens */}
        <div className="no-print mb-6 flex items-center justify-between gap-3 max-md:flex-wrap">
          <nav className="flex min-w-0 items-center gap-2 text-sm text-gray-500">
            <Link
              href="/dashboard"
              className="shrink-0 hover:text-brand-600 transition-colors"
            >
              Dashboard
            </Link>
            <span className="shrink-0">/</span>
            <Link
              href={`/empreendimentos/${property.id}`}
              className="min-w-0 truncate hover:text-brand-600 transition-colors"
            >
              {property.name}
            </Link>
            <span className="shrink-0">/</span>
            <span className="shrink-0 text-gray-900 font-medium whitespace-nowrap">
              Relatório de esforço
            </span>
          </nav>
          <div className="flex shrink-0 items-center gap-3 justify-end max-md:flex-wrap">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-0.5 bg-bg-soft rounded-lg">
                <button
                  type="button"
                  onClick={() => updateScope("month")}
                  className={`text-xs font-semibold px-2.5 py-1.5 rounded-md transition-all duration-300 ease-brand ${
                    scope === "month"
                      ? "bg-white shadow-sm text-navy"
                      : "text-text-soft hover:text-navy"
                  }`}
                >
                  Por mês
                </button>
                <button
                  type="button"
                  onClick={() => updateScope("all")}
                  className={`text-xs font-semibold px-2.5 py-1.5 rounded-md transition-all duration-300 ease-brand ${
                    scope === "all"
                      ? "bg-white shadow-sm text-navy"
                      : "text-text-soft hover:text-navy"
                  }`}
                >
                  Todas
                </button>
              </div>
              {scope === "month" && (
                <select
                  value={
                    availableMonths.includes(monthKey)
                      ? monthKey
                      : availableMonths[0] || monthKey
                  }
                  onChange={(e) => updateMonth(e.target.value)}
                  className="px-3 py-2 border border-bg-soft rounded-xl text-sm bg-white text-graphite focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2"
                >
                  {availableMonths.length === 0 && (
                    <option value={monthKey}>
                      {formatMonthLabel(monthKey)}
                    </option>
                  )}
                  {availableMonths.map((m) => (
                    <option key={m} value={m}>
                      {formatMonthLabel(m)}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div
              className="flex items-center gap-2 pl-3 ml-0 sm:ml-1 border-l border-bg-soft"
              role="group"
              aria-label="Enviar relatório"
            >
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setEmailOpen(true)}
                iconLeft={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                }
              >
                Preparar e-mail
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() =>
                  printAsBrandPdf({
                    propertyName: property.name,
                    reportType: BRAND_REPORT_TYPES.EFFORT,
                  })
                }
                iconLeft={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                  </svg>
                }
              >
                Salvar PDF
              </Button>
            </div>
          </div>
        </div>

        {/* Print header */}
        <header className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8 mb-6 break-inside-avoid">
          <div className="flex items-start justify-between gap-4 flex-wrap">
            <div>
              <p className="text-[11px] uppercase tracking-[0.2em] text-brand-700 font-bold mb-1">
                Relatório de esforço · {monthLabelText}
              </p>
              <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                {property.name}
              </h1>
              <p className="text-gray-500 text-sm mt-1">{property.address}</p>
            </div>
            <BrandMark />
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-6">
            <StatCard label="Visitas no período" value={stats.count} accent="brand" />
            <StatCard label="Acompanhamentos" value={stats.followUps} accent="gray" />
            <StatCard label="Reuniões" value={stats.meetings} accent="gray" />
            <StatCard label="Itens registrados" value={stats.items} accent="gray" />
          </div>
        </header>

        {/* Effort chart */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8 mb-6 break-inside-avoid">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-gray-900">
              {scope === "all"
                ? "Distribuição de esforço no período"
                : "Distribuição de esforço no mês"}
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              {monthLogs.length > 0
                ? `Pesos consolidados de ${monthLogs.length} ${
                    monthLogs.length === 1 ? "relatório" : "relatórios"
                  } · ${monthLabelText}`
                : "Nenhum relatório encontrado neste período."}
            </p>
          </div>
          <EffortStatusChart breakdown={monthEffort} />
        </section>

        {/* Visit list */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8">
          <h2 className="text-base font-bold text-gray-900 mb-4">
            Visitas do período
            <span className="text-gray-400 font-normal ml-2 text-sm">
              ({monthLogs.length})
            </span>
          </h2>

          {monthLogs.length === 0 ? (
            <p className="text-sm text-gray-400 italic py-6 text-center">
              Nenhuma visita registrada em {monthLabelText}.
            </p>
          ) : (
            <ul className="divide-y divide-bg-soft">
              {monthLogs.map((log) => (
                <EffortVisitBlock
                  key={log.id}
                  log={{
                    id: log.id,
                    date: log.date,
                    summary: log.summary,
                    agendaType: log.agendaType,
                    meetingType: log.meetingType,
                    userName: log.user.name,
                    agendaItems: log.agendaItems,
                    media: log.media,
                  }}
                />
              ))}
            </ul>
          )}
        </section>

        <ReportSignature
          user={sessionUser}
          reportTitle="Relatório de esforço"
          reportSubtitle={`${property.name} · ${monthLabelText}`}
          variant="print"
        />
      </main>

      <PrepareReportEmailModal
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        propertyId={property.id}
        eyebrow="Relatório de esforço"
        buildEmail={buildEffortEmail}
        pdfHint="Anexe o PDF do relatório ou outros arquivos se precisar."
        shareContext={effortShareContext}
      />
    </div>
  );
}

function StatCard({
  label,
  value,
  accent,
}: {
  label: string;
  value: number | string;
  accent: "brand" | "gray";
}) {
  const accentMap: Record<string, string> = {
    brand: "bg-brand-50 text-brand-700 ring-brand-500/20",
    gray: "bg-gray-50 text-gray-700 ring-gray-300/20",
  };
  return (
    <div className={`rounded-xl ring-1 px-4 py-3 ${accentMap[accent]}`}>
      <p className="text-[10px] uppercase tracking-wider font-semibold opacity-80">
        {label}
      </p>
      <p className="text-2xl font-extrabold tabular-nums leading-none mt-1">
        {value}
      </p>
    </div>
  );
}



export default function MonthlySummaryPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-bg">
          <Navbar />
          <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            <div className="h-8 bg-bg-soft rounded w-1/3 animate-pulse" />
          </main>
        </div>
      }
    >
      <MonthlySummaryPageInner />
    </Suspense>
  );
}
