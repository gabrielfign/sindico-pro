"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import DemandList, { DemandItem } from "@/components/DemandList";
import DemandStatusChart from "@/components/DemandStatusChart";
import ReportSignature from "@/components/reports/ReportSignature";
import BrandMark from "@/components/BrandMark";
import PreparePendingEmailModal from "@/components/PreparePendingEmailModal";
import type { ReportShareContext } from "@/components/PrepareReportEmailModal";
import Button from "@/components/ui/Button";
import { apiFetch, getSessionUser, SessionUser } from "@/lib/authClient";
import { summarizeBoard } from "@/lib/demand";
import {
  BRAND_REPORT_TYPES,
  printAsBrandPdf,
} from "@/lib/exportFileName";
import { formatMonthLabel, logMonthKey } from "@/lib/effort";
import { exporterFromSession } from "@/lib/reportShare";

interface AgendaItem {
  id: string;
  groupName: string;
  category: string;
  description: string;
  dueDate: string | null;
  completedAt: string | null;
  completionNote: string | null;
  completedBy: { id: string; name: string } | null;
}

interface Log {
  id: string;
  date: string;
  agendaType: string;
  meetingType: string;
  user: { name: string };
  agendaItems: AgendaItem[];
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

function isDateInMonth(date: string | Date, monthKey: string): boolean {
  const m = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!m) return false;
  const d = new Date(date);
  return (
    d.getFullYear() === Number(m[1]) && d.getMonth() + 1 === Number(m[2])
  );
}

function PendingSummaryPageInner() {
  const router = useRouter();
  const params = useParams();
  const search = useSearchParams();
  const initialMonth = search.get("month") || currentMonthKey();

  const [property, setProperty] = useState<PropertyData | null>(null);
  const [loading, setLoading] = useState(true);
  const [monthKey, setMonthKey] = useState<string>(initialMonth);
  const [scope, setScope] = useState<"month" | "all">("month");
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

  const allDemands = useMemo<DemandItem[]>(() => {
    if (!property) return [];
    const out: DemandItem[] = [];
    for (const log of property.logs) {
      for (const item of log.agendaItems) {
        // Board / relatório: com prazo ou concluídos (mesmo sem prazo).
        if (!item.dueDate && !item.completedAt) continue;
        out.push({
          ...item,
          source: {
            activityId: log.id,
            date: log.date,
            user: log.user,
            agendaType: log.agendaType,
            meetingType: log.meetingType,
          },
        });
      }
    }
    return out;
  }, [property]);

  const pendingDemands = useMemo(
    () => allDemands.filter((d) => !d.completedAt && d.dueDate),
    [allDemands]
  );

  const visibleDemands = useMemo(() => {
    if (scope === "all") return pendingDemands;
    // Por mês: só demandas com vencimento naquele mês (sem forçar atrasadas de outros meses).
    return pendingDemands.filter(
      (d) => d.dueDate && isDateInMonth(d.dueDate, monthKey)
    );
  }, [pendingDemands, monthKey, scope]);

  /** Itens do gráfico alinhados ao recorte da lista (mês ou todas). */
  const chartDemands = useMemo(() => {
    if (scope === "all") return allDemands;
    return allDemands.filter((d) => {
      if (d.dueDate && isDateInMonth(d.dueDate, monthKey)) return true;
      if (d.completedAt && isDateInMonth(d.completedAt, monthKey)) return true;
      return false;
    });
  }, [allDemands, monthKey, scope]);

  const boardSummary = useMemo(
    () => summarizeBoard(chartDemands),
    [chartDemands]
  );

  const availableMonths = useMemo(() => {
    if (!property) return [] as string[];
    const set = new Set<string>();
    for (const d of allDemands) {
      if (d.dueDate) set.add(logMonthKey(d.dueDate));
      set.add(logMonthKey(d.source!.date));
    }
    set.add(currentMonthKey());
    return Array.from(set).sort().reverse();
  }, [allDemands, property]);

  const updateMonth = (next: string) => {
    setMonthKey(next);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("month", next);
      window.history.replaceState({}, "", url.toString());
    }
  };

  const monthLabelText = formatMonthLabel(monthKey);
  const periodLabel = scope === "month" ? monthLabelText : "Geral";

  const buildPendingSnapshot = useCallback(() => {
    if (!property) {
      throw new Error("Empreendimento não carregado.");
    }
    return {
      version: 1 as const,
      type: "pending" as const,
      createdAt: new Date().toISOString(),
      property: {
        id: property.id,
        name: property.name,
        address: property.address,
      },
      periodLabel,
      reportTitle: "Relatório de Pendências",
      exporter: exporterFromSession(sessionUser),
      payload: {
        scope,
        monthKey: scope === "month" ? monthKey : null,
        boardSummary,
        demands: visibleDemands.map((d) => ({
          id: d.id,
          groupName: d.groupName,
          category: d.category,
          description: d.description,
          dueDate: d.dueDate,
          completedAt: d.completedAt,
          completionNote: d.completionNote,
          completedBy: d.completedBy
            ? { id: d.completedBy.id, name: d.completedBy.name }
            : null,
          source: d.source
            ? {
                activityId: d.source.activityId,
                date: d.source.date,
                user: d.source.user,
                agendaType: d.source.agendaType,
                meetingType: d.source.meetingType,
              }
            : undefined,
        })),
      },
    };
  }, [
    property,
    periodLabel,
    sessionUser,
    scope,
    monthKey,
    boardSummary,
    visibleDemands,
  ]);

  const pendingShareContext = useMemo<ReportShareContext>(
    () => ({
      reportType: "pending",
      filters: {
        scope,
        monthKey: scope === "month" ? monthKey : null,
      },
      buildSnapshot: buildPendingSnapshot,
    }),
    [scope, monthKey, buildPendingSnapshot]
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

  return (
    <div className="min-h-screen bg-bg">
      <div className="no-print">
        <Navbar />
      </div>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print-sheet">
        {/* Toolbar */}
        <div className="no-print mb-6 flex items-center justify-between gap-3 flex-wrap">
          <nav className="flex items-center gap-2 text-sm text-gray-500">
            <Link
              href="/dashboard"
              className="hover:text-brand-600 transition-colors"
            >
              Dashboard
            </Link>
            <span>/</span>
            <Link
              href={`/empreendimentos/${property.id}`}
              className="hover:text-brand-600 transition-colors"
            >
              {property.name}
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">Pendências</span>
          </nav>
          <div className="flex items-center gap-3 flex-wrap justify-end">
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1 p-0.5 bg-bg-soft rounded-lg">
                <button
                  type="button"
                  onClick={() => setScope("month")}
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
                  onClick={() => setScope("all")}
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
                  value={monthKey}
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
              className="flex items-center gap-2 flex-wrap pl-3 ml-0 sm:ml-1 border-l border-bg-soft"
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
                    reportType: BRAND_REPORT_TYPES.PENDING,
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
              <p className="text-[11px] uppercase tracking-[0.2em] text-amber-700 font-bold mb-1">
                Demandas em andamento
                {scope === "month" ? ` · ${monthLabelText}` : " · Geral"}
              </p>
              <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">
                {property.name}
              </h1>
              <p className="text-gray-500 text-sm mt-1">{property.address}</p>
              {scope === "month" && (
                <p className="text-xs text-gray-500 mt-2">
                  Somente demandas com vencimento em{" "}
                  <strong>{monthLabelText}</strong>. Use{" "}
                  <strong>Todas</strong> para ver o portfólio completo de
                  pendências.
                </p>
              )}
            </div>
            <BrandMark />
          </div>

          <div className="mt-6 pt-6 border-t border-gray-100">
            <DemandStatusChart summary={boardSummary} />
          </div>
        </header>

        {/* Demand list (read-only on print) */}
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8">
          <DemandList
            items={visibleDemands}
            readonly
            emptyLabel={
              scope === "month"
                ? `Nenhuma demanda em andamento com vencimento em ${monthLabelText}.`
                : "Nenhuma demanda em andamento. Tudo em dia."
            }
          />
        </section>

        <ReportSignature
          user={sessionUser}
          reportTitle="Relatório de Pendências"
          reportSubtitle={
            scope === "month"
              ? `${property.name} · ${monthLabelText}`
              : `${property.name} · Geral`
          }
          variant="print"
        />
      </main>

      <PreparePendingEmailModal
        open={emailOpen}
        onClose={() => setEmailOpen(false)}
        propertyId={property.id}
        propertyName={property.name}
        periodLabel={periodLabel}
        summary={boardSummary}
        demands={chartDemands}
        senderName={sessionUser?.name || ""}
        shareContext={pendingShareContext}
      />
    </div>
  );
}



export default function PendingSummaryPage() {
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
      <PendingSummaryPageInner />
    </Suspense>
  );
}
