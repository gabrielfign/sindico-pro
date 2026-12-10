"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import PropertyContactsPanel from "@/components/PropertyContactsPanel";
import DemandBoard from "@/components/DemandBoard";
import DemandStatusChart from "@/components/DemandStatusChart";
import EffortStatusChart from "@/components/EffortStatusChart";
import LogCard, { DraftReportRow } from "@/components/LogCard";
import type { DemandItem } from "@/components/DemandList";
import { apiFetch, clearSession, getSessionUser, isUnauthorized } from "@/lib/authClient";
import { aggregateEffort, formatMonthLabel, logMonthKey } from "@/lib/effort";
import { sortLogsByVisitDate } from "@/lib/activityLog";
import {
  listDraftsForProperty,
  type DraftIndexEntry,
} from "@/lib/reportDraft";
import { summarizeBoard, type BoardColumnId, type BoardSummary } from "@/lib/demand";

interface AgendaItemRow {
  id: string;
  groupName: string;
  category: string;
  description: string;
  dueDate: string | null;
  completedAt: string | null;
  completionNote: string | null;
  completionMedia?: string | null;
  completedBy: { id: string; name: string } | null;
}

interface LogRow {
  id: string;
  title: string;
  status: string;
  score: number;
  date: string;
  summary: string;
  agendaType: string;
  meetingType: string;
  user: { name: string };
  updatedAt?: string | null;
  updatedBy?: { id: string; name: string } | null;
  agendaItems: AgendaItemRow[];
  media: { id: string; url: string; type: string; name: string }[];
}

interface PropertyDetail {
  id: string;
  name: string;
  address: string;
  state: string;
  type: string;
  area: string;
  units: string;
  since: string;
  description: string;
  sharePointFolderUrl: string;
  contacts: { id: string; name: string; email: string; role: string }[];
  logs: LogRow[];
  _count: {
    logs: number;
    documents: number;
    managementReports: number;
    atas: number;
    supervisionRequests: number;
  };
}

function formatDateBR(raw: string): string {
  return new Date(raw).toLocaleDateString("pt-BR", {
    day: "2-digit", month: "2-digit", year: "numeric",
  });
}

export default function PropertyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [pendingDeleteLog, setPendingDeleteLog] = useState<LogRow | null>(null);
  const [deletingLog, setDeletingLog] = useState(false);
  const [deleteLogError, setDeleteLogError] = useState("");
  const [propertyDrafts, setPropertyDrafts] = useState<DraftIndexEntry[]>([]);
  const [focusColumn, setFocusColumn] = useState<BoardColumnId | null>(null);
  const [focusToken, setFocusToken] = useState(0);
  const [monthFilter, setMonthFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const sessionRole = getSessionUser()?.currentOrgRole;
  const isAdmin = sessionRole === "OWNER" || sessionRole === "ADMIN";

  // Demandas de todos os relatórios do imóvel (board + gráficos).
  const allDemands = useMemo<DemandItem[]>(() => {
    if (!property) return [];
    const out: DemandItem[] = [];
    for (const log of property.logs) {
      for (const item of log.agendaItems || []) {
        if (!item.dueDate && !item.completedAt) continue;
        out.push({
          ...item,
          source: {
            activityId: log.id,
            date: log.date,
            title: log.title,
            summary: log.summary,
            user: log.user,
            agendaType: log.agendaType,
            meetingType: log.meetingType,
          },
        });
      }
    }
    return out;
  }, [property]);

  const boardSummary = useMemo(
    () => summarizeBoard(allDemands),
    [allDemands]
  );
  const currentMonth = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, []);

  // Lista de meses disponíveis para o filtro do histórico (mais recente primeiro).
  const availableMonths = useMemo(() => {
    if (!property) return [] as { key: string; label: string }[];
    const monthFormatter = new Intl.DateTimeFormat("pt-BR", {
      month: "long",
      year: "numeric",
    });
    const seen = new Map<string, string>();
    for (const log of property.logs) {
      const d = new Date(log.date);
      if (Number.isNaN(d.getTime())) continue;
      const key = logMonthKey(log.date);
      if (!seen.has(key)) {
        const label = monthFormatter
          .format(d)
          .replace(/^./, (c) => c.toUpperCase());
        seen.set(key, label);
      }
    }
    return Array.from(seen.entries())
      .map(([key, label]) => ({ key, label }))
      .sort((a, b) => (a.key < b.key ? 1 : -1));
  }, [property]);

  // Histórico filtrado por mês e busca por título/resumo (como no original).
  const filteredLogs = useMemo(() => {
    if (!property) return [] as LogRow[];
    const q = searchQuery.trim().toLowerCase();
    return sortLogsByVisitDate(
      property.logs.filter((log) => {
        if (monthFilter !== "all" && logMonthKey(log.date) !== monthFilter) {
          return false;
        }
        if (q) {
          const hay = `${log.title || ""} ${log.summary || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
    );
  }, [property, monthFilter, searchQuery]);

  // Rascunhos no topo da listagem (busca por título; filtro de mês não os oculta).
  const filteredDrafts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return propertyDrafts;
    return propertyDrafts.filter((d) => {
      const hay = `${d.title || ""} ${d.agendaHint || ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [propertyDrafts, searchQuery]);

  const isFiltering = monthFilter !== "all" || searchQuery.trim().length > 0;
  const hasAnyReports =
    (property?.logs.length ?? 0) > 0 || propertyDrafts.length > 0;

  // Último relatório (para a linha "Última visita" do cabeçalho).
  const latestLog = useMemo(
    () =>
      property && property.logs.length > 0
        ? sortLogsByVisitDate(property.logs)[0]
        : null,
    [property]
  );

  const clearFilters = () => {
    setMonthFilter("all");
    setSearchQuery("");
  };

  const focusBoardColumn = (col: BoardColumnId) => {
    setFocusColumn(col);
    setFocusToken((n) => n + 1);
    document
      .getElementById("demand-board")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  /** Abre o relatório (só leitura, demanda em foco). */
  const openReport = (activityId: string, demandId?: string) => {
    const q = new URLSearchParams({ activityId, view: "1" });
    if (demandId) q.set("demand", demandId);
    router.push(`/empreendimentos/${id}/novo-relatorio?${q.toString()}`);
  };

  /** Abre o relatório de origem da demanda (só leitura, demanda em foco). */
  const handleOpenSource = (activityId: string, demandId: string) => {
    openReport(activityId, demandId);
  };

  const handleDemandChanged = (updated: DemandItem) => {
    setProperty((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        logs: prev.logs.map((log) => ({
          ...log,
          agendaItems: (log.agendaItems || []).map((ai) =>
            ai.id === updated.id
              ? {
                  ...ai,
                  dueDate: updated.dueDate,
                  completedAt: updated.completedAt,
                  completionNote: updated.completionNote,
                  completionMedia: updated.completionMedia,
                  completedBy: updated.completedBy,
                  description: updated.description ?? ai.description,
                }
              : ai
          ),
        })),
      };
    });
  };

  const handleDelete = async () => {
    if (!property) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await apiFetch(`/api/properties/${property.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeleteError(data.error || "Erro ao excluir o empreendimento.");
        return;
      }
      router.push("/empreendimentos");
      router.refresh();
    } catch {
      setDeleteError("Algo não saiu como esperado. Nada foi perdido — tente novamente em um instante.");
    } finally {
      setDeleting(false);
    }
  };

  const handleDeleteLog = async () => {
    if (!pendingDeleteLog) return;
    setDeletingLog(true);
    setDeleteLogError("");
    try {
      const res = await apiFetch(`/api/activities/${pendingDeleteLog.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setDeleteLogError(data.error || "Erro ao excluir o relatório.");
        return;
      }
      setProperty((prev) =>
        prev
          ? {
              ...prev,
              logs: prev.logs.filter((l) => l.id !== pendingDeleteLog.id),
            }
          : prev
      );
      setPendingDeleteLog(null);
    } catch {
      setDeleteLogError("Algo não saiu como esperado. Nada foi perdido — tente novamente em um instante.");
    } finally {
      setDeletingLog(false);
    }
  };

  useEffect(() => {
    if (!getSessionUser()) { router.push("/login"); return; }

    apiFetch(`/api/properties/${id}`)
      .then((res) => {
        if (isUnauthorized(res)) { clearSession(); router.replace("/login"); return null; }
        return res.ok ? res.json() : null;
      })
      .then((data) => { if (data) setProperty(data); setLoading(false); })
      .catch(() => setLoading(false));
  }, [id, router]);

  useEffect(() => {
    setPropertyDrafts(listDraftsForProperty(id));
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-bg">
        <Navbar />
        <Container as="main" className="py-8">
          <div className="h-8 w-48 bg-bg-soft rounded animate-pulse mb-4" />
          <div className="h-64 bg-white rounded-2xl border border-bg-soft animate-pulse" />
        </Container>
      </div>
    );
  }

  if (!property) {
    return (
      <div className="min-h-screen bg-bg">
        <Navbar />
        <Container as="main" className="py-8 text-center">
          <p className="text-lg text-text-soft">Empreendimento não encontrado.</p>
          <Link href="/empreendimentos" className="text-brand-700 font-medium mt-2 inline-block">
            ← Voltar ao portfólio
          </Link>
        </Container>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-6 md:py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-text-soft mb-6">
          <Link href="/dashboard" className="hover:text-brand-700 transition-colors">
            Dashboard
          </Link>
          <span>/</span>
          <span className="text-navy font-medium">{property.name}</span>
        </nav>

        {/* Cartão principal: cabeçalho + esforço + visão das demandas */}
        <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-5 md:p-6 mb-6">
          <div className="flex flex-col gap-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h1 className="text-2xl font-bold text-navy tracking-tight">
                  {property.name}
                </h1>
                <p className="text-text-soft mt-1 text-sm">{property.address}</p>
                <div className="flex items-center gap-2 mt-2 flex-wrap">
                  {property.type && (
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                        property.type === "Residencial"
                          ? "bg-moss-soft text-moss ring-1 ring-moss/20"
                          : "bg-brand-50 text-brand-700 ring-1 ring-brand-500/20"
                      }`}
                    >
                      {property.type}
                    </span>
                  )}
                  {property.state && (
                    <span className="text-xs font-bold text-white bg-brand-500 px-2 py-0.5 rounded-md">
                      {property.state}
                    </span>
                  )}
                </div>
                {latestLog && (
                  <p className="text-xs text-text-soft mt-2">
                    <span className="text-text-muted">Última visita</span>{" "}
                    <span className="font-semibold text-navy tabular-nums">
                      {formatDateBR(latestLog.date)}
                    </span>
                    <span className="text-text-muted">
                      {" "}
                      · {latestLog.user.name.split(" ")[0]}
                    </span>
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <Link
                  href={`/empreendimentos/${property.id}/documentos`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1.5 rounded-lg transition-all duration-200 ease-brand whitespace-nowrap"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Documentos
                </Link>
                <Link
                  href={`/empreendimentos/${property.id}/atas`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1.5 rounded-lg transition-all duration-200 ease-brand whitespace-nowrap"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Atas
                </Link>
                <Link
                  href={`/empreendimentos/${property.id}/gerencial`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1.5 rounded-lg transition-all duration-200 ease-brand whitespace-nowrap"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 17v-6a2 2 0 012-2h2a2 2 0 012 2v6m-6 4h6a2 2 0 002-2V5a2 2 0 00-2-2h-6a2 2 0 00-2 2v14a2 2 0 002 2z" />
                  </svg>
                  Relatório Gerencial
                </Link>
                <Link
                  href={`/empreendimentos/${property.id}/supervisao`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1.5 rounded-lg transition-all duration-200 ease-brand whitespace-nowrap"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
                  </svg>
                  Supervisão
                </Link>
                {isAdmin && (
                  <>
                    <Link
                      href={`/empreendimentos/${property.id}/editar`}
                      className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 px-2.5 py-1.5 rounded-lg hover:bg-brand-100 transition-all duration-200 ease-brand"
                    >
                      Editar
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setDeleteError("");
                        setConfirmDelete(true);
                      }}
                      className="text-xs font-semibold text-red-700 bg-red-50 border border-red-100 px-2.5 py-1.5 rounded-lg hover:bg-red-100 transition-all duration-200 ease-brand"
                    >
                      Excluir
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Esforço + visão das demandas */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
              <EffortPanel logs={property.logs} propertyId={property.id} />
              <PendingPanel
                summary={boardSummary}
                onSelectColumn={focusBoardColumn}
                propertyId={property.id}
                monthKey={currentMonth}
              />
            </div>
          </div>
        </div>

        {/* Board de demandas */}
        <section id="demand-board" className="mb-10 scroll-mt-24">
          <div className="mb-4">
            <Eyebrow tone="brand">Operação</Eyebrow>
            <h2 className="text-2xl font-bold text-navy tracking-tight mt-1">
              Demandas
            </h2>
          </div>
          <DemandBoard
            items={allDemands}
            focusColumn={focusColumn}
            focusNonce={focusToken}
            onOpenSource={handleOpenSource}
            onDemandChanged={handleDemandChanged}
          />
        </section>

        {/* Relatórios (histórico) */}
        <section id="report-history" className="mb-10 scroll-mt-24">
          <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
            <div>
              <Eyebrow tone="brand">Histórico</Eyebrow>
              <h2 className="text-2xl font-bold text-navy tracking-tight mt-1">
                Relatórios
                <span className="text-sm font-semibold text-text-muted align-middle ml-2 tabular-nums">
                  {property.logs.length}
                </span>
              </h2>
              <p className="text-xs text-text-soft mt-0.5">
                Cada relatório registra uma visita ou reunião e pode conter
                várias demandas.
              </p>
            </div>
            <Link
              href={`/empreendimentos/${property.id}/novo-relatorio`}
              className="inline-flex items-center gap-2 bg-brand-500 text-white px-5 py-2.5 rounded-xl font-semibold text-sm hover:bg-brand-600 transition-all duration-300 ease-brand shadow-brand"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              Novo Relatório
            </Link>
          </div>

          {!hasAnyReports ? (
            <div className="bg-white rounded-2xl border border-bg-soft p-12 text-center shadow-card">
              <p className="text-text-soft text-lg">
                Nenhum relatório encontrado.
              </p>
              <Link
                href={`/empreendimentos/${property.id}/novo-relatorio`}
                className="inline-block mt-4 text-brand-600 font-medium text-sm hover:underline"
              >
                Criar primeiro relatório →
              </Link>
            </div>
          ) : (
            <>
              {/* Filtros — só quando há relatórios salvos */}
              {property.logs.length > 0 && (
                <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-4 mb-4">
                  <div className="flex flex-col md:flex-row md:items-center gap-3">
                    <div className="flex-1 relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z" />
                        </svg>
                      </span>
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Buscar por título ou resumo..."
                        className="w-full pl-9 pr-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 transition-all duration-300 ease-brand placeholder:text-text-muted"
                      />
                    </div>
                    <div className="md:w-56">
                      <select
                        value={monthFilter}
                        onChange={(e) => setMonthFilter(e.target.value)}
                        className="w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 transition-all duration-300 ease-brand"
                      >
                        <option value="all">Todos os meses</option>
                        {availableMonths.map((m) => (
                          <option key={m.key} value={m.key}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </div>
                    {isFiltering && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="text-xs font-semibold text-text-soft hover:text-text px-3 py-2 rounded-lg hover:bg-bg-soft whitespace-nowrap transition-all duration-300 ease-brand"
                      >
                        Limpar filtros
                      </button>
                    )}
                  </div>
                  {isFiltering && (
                    <p className="mt-3 text-xs text-text-soft">
                      Mostrando{" "}
                      <span className="font-semibold text-text">
                        {filteredLogs.length}
                      </span>{" "}
                      de {property.logs.length} relatórios
                      {filteredDrafts.length > 0
                        ? ` · ${filteredDrafts.length} rascunho${
                            filteredDrafts.length === 1 ? "" : "s"
                          }`
                        : ""}
                    </p>
                  )}
                </div>
              )}

              {filteredLogs.length === 0 &&
              filteredDrafts.length === 0 &&
              isFiltering ? (
                <div className="bg-white rounded-2xl border border-bg-soft p-12 text-center shadow-card">
                  <p className="text-text-soft text-sm">
                    Nenhum relatório corresponde aos filtros.
                  </p>
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="mt-3 text-sm text-brand-600 font-medium hover:underline"
                  >
                    Limpar filtros
                  </button>
                </div>
              ) : (
                <div className="max-h-[40rem] overflow-y-auto overscroll-contain space-y-4 pr-1">
                  {filteredDrafts.map((draft) => (
                    <DraftReportRow
                      key={draft.draftId}
                      draft={draft}
                      propertyId={property.id}
                    />
                  ))}
                  {filteredLogs.map((log) => (
                    <div
                      key={log.id}
                      id={`log-${log.id}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => openReport(log.id)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          openReport(log.id);
                        }
                      }}
                      className="cursor-pointer scroll-mt-24 text-left"
                    >
                      <LogCard
                        log={log}
                        headerActions={
                          isAdmin ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDeleteLogError("");
                                setPendingDeleteLog(log);
                              }}
                              className="text-[10px] font-semibold text-red-700 bg-white border border-red-100 px-2 py-1 rounded-md hover:bg-red-50 whitespace-nowrap"
                            >
                              Excluir
                            </button>
                          ) : null
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        {/* Contatos — por último */}
        <PropertyContactsPanel propertyId={property.id} />
      </Container>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir empreendimento?"
        description={`Confirmar exclusão? "${property.name}" e todos os seus relatórios, documentos, atas e contatos serão removidos. Essa ação não pode ser desfeita.`}
        confirmLabel="Excluir"
        danger
        busy={deleting}
        error={deleteError || undefined}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!deleting) {
            setConfirmDelete(false);
            setDeleteError("");
          }
        }}
      />

      <ConfirmDialog
        open={pendingDeleteLog != null}
        title="Excluir relatório?"
        description="O registro da visita e as demandas ligadas a ele saem do histórico."
        confirmLabel="Excluir"
        danger
        busy={deletingLog}
        error={deleteLogError || undefined}
        onConfirm={handleDeleteLog}
        onCancel={() => {
          if (!deletingLog) {
            setPendingDeleteLog(null);
            setDeleteLogError("");
          }
        }}
      />
    </div>
  );
}

function EffortPanel({
  logs,
  propertyId,
}: {
  logs: LogRow[];
  propertyId: string;
}) {
  const [monthKey, setMonthKey] = useState("all");
  const availableMonths = useMemo(() => {
    const set = new Set(logs.map((log) => logMonthKey(log.date)));
    const now = new Date();
    set.add(
      `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`
    );
    return Array.from(set).sort().reverse();
  }, [logs]);
  const filteredLogs = useMemo(() => {
    if (monthKey === "all") return logs;
    return logs.filter((log) => logMonthKey(log.date) === monthKey);
  }, [logs, monthKey]);
  const breakdown = useMemo(
    () => aggregateEffort(filteredLogs),
    [filteredLogs]
  );
  const periodLabel =
    monthKey === "all" ? "Todos os meses" : formatMonthLabel(monthKey);
  const countLabel =
    breakdown.reportCount === 0
      ? "nenhum relatório ainda"
      : `${breakdown.reportCount} ${
          breakdown.reportCount === 1 ? "relatório" : "relatórios"
        }`;

  return (
    <div className="h-full rounded-xl border border-bg-soft p-5 bg-gradient-to-br from-bg-soft/40 to-white shadow-card flex flex-col">
      <div className="mb-3">
        <h2 className="text-sm font-bold text-navy">
          Ritmo do imóvel
        </h2>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[11px] text-text-soft min-w-0 truncate">
            {periodLabel} · {countLabel}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <label className="sr-only" htmlFor="effort-month-filter">
              Filtrar esforço por mês
            </label>
            <select
              id="effort-month-filter"
              value={monthKey}
              onChange={(e) => setMonthKey(e.target.value)}
              className="px-2 py-1 border border-bg-soft rounded-lg text-[11px] font-medium bg-white text-graphite focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            >
              <option value="all">Todos os meses</option>
              {availableMonths.map((m) => (
                <option key={m} value={m}>
                  {formatMonthLabel(m)}
                </option>
              ))}
            </select>
            <Link
              href={`/empreendimentos/${propertyId}/resumo-mensal?month=${monthKey}`}
              className="inline-flex items-center text-[11px] font-semibold text-brand-700 hover:text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2 py-1 rounded-lg transition-all duration-300 ease-brand whitespace-nowrap"
            >
              Relatório de esforço
            </Link>
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <EffortStatusChart breakdown={breakdown} />
      </div>
    </div>
  );
}

function PendingPanel({
  summary,
  onSelectColumn,
  propertyId,
  monthKey,
}: {
  summary: BoardSummary;
  onSelectColumn: (column: BoardColumnId) => void;
  propertyId: string;
  monthKey: string;
}) {
  return (
    <div className="h-full rounded-xl border border-bg-soft p-5 bg-gradient-to-br from-bg-soft/40 to-white shadow-card flex flex-col">
      <div className="flex items-center justify-between mb-3.5 flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-bold text-navy">Visão das demandas</h2>
          <p className="text-[11px] text-text-soft mt-0.5">Clique na coluna</p>
        </div>
        <Link
          href={`/empreendimentos/${propertyId}/resumo-pendencias?month=${monthKey}`}
          className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 hover:text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1 rounded-lg transition-all duration-300 ease-brand"
        >
          Relatório de pendências
        </Link>
      </div>

      <div className="flex-1 min-h-0">
        <DemandStatusChart
          summary={summary}
          onSelectColumn={onSelectColumn}
        />
      </div>
    </div>
  );
}
