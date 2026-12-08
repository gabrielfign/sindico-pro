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
import EffortChart from "@/components/EffortChart";
import ScoreDisplay from "@/components/ScoreDisplay";
import StatusBadge from "@/components/StatusBadge";
import type { DemandItem } from "@/components/DemandList";
import { apiFetch, clearSession, getSessionUser, isUnauthorized } from "@/lib/authClient";
import { aggregateEffort, logMonthKey } from "@/lib/effort";
import { sortLogsByVisitDate } from "@/lib/activityLog";
import { summarizeBoard, type BoardColumnId } from "@/lib/demand";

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
  highlighted?: boolean;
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
  const [favBusy, setFavBusy] = useState(false);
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
  const effort = useMemo(
    () => aggregateEffort(property?.logs ?? []),
    [property]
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

  const isFiltering = monthFilter !== "all" || searchQuery.trim().length > 0;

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

  /** Abre o relatório de origem da demanda (só leitura, demanda em foco). */
  const handleOpenSource = (activityId: string, demandId: string) => {
    router.push(
      `/empreendimentos/${id}/novo-relatorio?activityId=${activityId}&view=1&demand=${demandId}`
    );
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

  const toggleFavorite = async () => {
    if (!property || favBusy) return;
    const next = !property.highlighted;
    setFavBusy(true);
    setProperty({ ...property, highlighted: next });
    try {
      const res = await apiFetch(`/api/me/favorites/${property.id}`, {
        method: next ? "PUT" : "DELETE",
      });
      if (!res.ok) throw new Error("toggle failed");
    } catch {
      setProperty({ ...property, highlighted: !next });
    } finally {
      setFavBusy(false);
    }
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
      setDeleteError("Erro de conexão. Tente novamente.");
    } finally {
      setDeleting(false);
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

  const c = property._count;

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-6 md:py-8">
        {/* Breadcrumb */}
        <nav className="mb-4 text-sm text-text-soft">
          <Link href="/dashboard" className="hover:text-brand-700 transition-colors">
            Início
          </Link>
          <span className="mx-2">›</span>
          <Link href="/dashboard" className="hover:text-brand-700 transition-colors">
            Dashboard
          </Link>
          <span className="mx-2">›</span>
          <span className="text-navy font-medium">{property.name}</span>
        </nav>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2">
              <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${property.type === "Residencial" ? "bg-violet-50 text-violet-700 ring-1 ring-violet-600/20" : "bg-sky-50 text-sky-700 ring-1 ring-sky-600/20"}`}>
                {property.type}
              </span>
              <span className="text-[10px] font-semibold text-text-muted bg-bg-soft px-2 py-0.5 rounded-full">
                {property.state}
              </span>
            </div>
            <h1 className="text-2xl font-bold text-navy mt-2 tracking-tight">
              {property.name}
            </h1>
            <p className="text-text-soft mt-1">{property.address}</p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleFavorite}
              disabled={favBusy}
              aria-pressed={!!property.highlighted}
              className={`inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-xl border transition-all duration-300 ease-brand disabled:opacity-60 ${
                property.highlighted
                  ? "bg-amber-50 border-amber-200 text-amber-600"
                  : "bg-white border-bg-soft text-text-soft hover:text-amber-600 hover:border-amber-200"
              }`}
            >
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill={property.highlighted ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9 2.9-6z" />
              </svg>
              {property.highlighted ? "Favorito" : "Favoritar"}
            </button>
            {isAdmin && (
              <>
                <Link
                  href={`/empreendimentos/${property.id}/editar`}
                  className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
                >
                  Editar
                </Link>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 bg-white border border-red-200 text-sm font-medium text-critical px-3.5 py-2 rounded-xl hover:bg-red-50 transition-all duration-300 ease-brand"
                >
                  Excluir
                </button>
              </>
            )}
          </div>
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Relatórios", value: c.logs, icon: "📋" },
            { label: "Documentos", value: c.documents, icon: "📄", href: `/empreendimentos/${property.id}/documentos` },
            { label: "Gerenciais", value: c.managementReports, icon: "📊", href: `/empreendimentos/${property.id}/gerencial` },
            { label: "Atas", value: c.atas, icon: "📝", href: `/empreendimentos/${property.id}/atas` },
            { label: "Supervisões", value: c.supervisionRequests, icon: "🔍", href: `/empreendimentos/${property.id}/supervisao` },
          ].map((s) => {
            const inner = (
              <>
                <p className="text-2xl font-bold tabular-nums text-navy">{s.value}</p>
                <p className="text-[11px] text-text-soft mt-0.5">{s.label}</p>
              </>
            );
            const cls = "rounded-xl border border-bg-soft bg-white shadow-card p-3 text-center";
            return "href" in s && s.href ? (
              <Link key={s.label} href={s.href} className={`${cls} hover:border-brand-300 transition-all duration-300 ease-brand block`}>
                {inner}
              </Link>
            ) : (
              <div key={s.label} className={cls}>
                {inner}
              </div>
            );
          })}
        </div>

        {/* Atalhos de relatórios */}
        <div className="flex flex-wrap gap-2 mb-6">
          <Link
            href={`/empreendimentos/${property.id}/resumo-mensal`}
            className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
          >
            Relatório de esforço
          </Link>
          <Link
            href={`/empreendimentos/${property.id}/resumo-pendencias`}
            className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
          >
            Relatório de pendências
          </Link>
          <Link
            href={`/empreendimentos/${property.id}/documentos`}
            className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
          >
            Documentos ({c.documents})
          </Link>
          <Link
            href={`/empreendimentos/${property.id}/atas`}
            className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
          >
            Atas ({c.atas})
          </Link>
          <Link
            href={`/empreendimentos/${property.id}/gerencial`}
            className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
          >
            Gerencial ({c.managementReports})
          </Link>
          <Link
            href={`/empreendimentos/${property.id}/supervisao`}
            className="inline-flex items-center gap-1.5 bg-white border border-bg-soft text-sm font-medium text-navy px-3.5 py-2 rounded-xl hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand"
          >
            Supervisão ({c.supervisionRequests})
          </Link>
        </div>

        {/* Esforço + visão das demandas */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch mb-10">
          <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4 flex flex-col">
            <div className="mb-3">
              <h2 className="text-sm font-bold text-navy">
                Onde está indo o esforço
              </h2>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-[11px] text-text-soft min-w-0 truncate">
                  {property.logs.length === 0
                    ? "nenhum relatório ainda"
                    : `${property.logs.length} ${property.logs.length === 1 ? "relatório" : "relatórios"}`}
                </p>
                <Link
                  href={`/empreendimentos/${property.id}/resumo-mensal?month=${currentMonth}`}
                  className="inline-flex items-center text-[11px] font-semibold text-brand-700 hover:text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2 py-1 rounded-lg transition-all duration-300 ease-brand whitespace-nowrap"
                >
                  Ver relatório completo →
                </Link>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              <EffortChart breakdown={effort} variant="compact" />
            </div>
          </section>

          <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4 flex flex-col">
            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
              <div>
                <h2 className="text-sm font-bold text-navy">Visão das demandas</h2>
                <p className="text-[11px] text-text-soft mt-0.5">
                  Clique na coluna
                </p>
              </div>
              <Link
                href={`/empreendimentos/${property.id}/resumo-pendencias?month=${currentMonth}`}
                className="text-[11px] font-semibold text-brand-700 hover:text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1 rounded-lg transition-all duration-300 ease-brand"
              >
                Relatório de pendências
              </Link>
            </div>
            <div className="flex-1 min-h-0">
              <DemandStatusChart
                summary={boardSummary}
                onSelectColumn={focusBoardColumn}
              />
            </div>
          </section>
        </div>

        {/* Board de tarefas */}
        <section id="demand-board" className="mb-10 scroll-mt-24">
          <div className="mb-4">
            <Eyebrow tone="brand">Operação</Eyebrow>
            <h2 className="text-2xl font-bold text-navy tracking-tight mt-1">
              Board de tarefas
            </h2>
            <p className="text-xs text-text-soft mt-0.5">
              Arraste os cartões entre as colunas para atualizar o status
            </p>
          </div>
          <DemandBoard
            items={allDemands}
            focusColumn={focusColumn}
            focusNonce={focusToken}
            onOpenSource={handleOpenSource}
            onDemandChanged={handleDemandChanged}
          />
        </section>

        {/* Relatórios da visita (histórico) */}
        <section id="report-history" className="mb-10 scroll-mt-24">
          <div className="flex items-end justify-between mb-4 flex-wrap gap-3">
            <div>
              <Eyebrow tone="brand">Histórico</Eyebrow>
              <h2 className="text-2xl font-bold text-navy tracking-tight mt-1">
                Relatórios da visita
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
              + Novo Relatório
            </Link>
          </div>

          {property.logs.length === 0 ? (
            <div className="bg-white rounded-2xl border border-bg-soft p-12 text-center shadow-card">
              <p className="text-text-soft text-lg">
                Nenhum relatório registrado ainda.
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
              {/* Filtros */}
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
                  </p>
                )}
              </div>

              {filteredLogs.length === 0 && isFiltering ? (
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
                <ul className="space-y-1.5">
                  {filteredLogs.map((log) => (
                    <li
                      key={log.id}
                      className="flex items-center gap-3 rounded-lg border border-bg-soft bg-white px-3 py-2.5"
                    >
                      <ScoreDisplay score={log.score} size="sm" />
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/empreendimentos/${property.id}/novo-relatorio?activityId=${log.id}&view=1`}
                          className="text-sm font-semibold text-navy truncate block hover:text-brand-700"
                        >
                          {log.title || "Relatório de vistoria"}
                        </Link>
                        <p className="text-[11px] text-text-soft">
                          {log.user.name.split(" ")[0]} · {formatDateBR(log.date)}
                        </p>
                      </div>
                      <StatusBadge status={log.status} size="sm" />
                      <Link
                        href={`/empreendimentos/${property.id}/novo-relatorio?activityId=${log.id}`}
                        className="text-[11px] font-semibold text-brand-700 hover:text-brand-800 shrink-0"
                      >
                        Editar
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </section>

        {/* Informações */}
        <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4 md:p-5 mb-10">
          <Eyebrow tone="brand">Detalhes</Eyebrow>
          <h2 className="text-2xl font-bold text-navy tracking-tight mt-1">
            Informações
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
            <div>
              <h3 className="text-sm font-bold text-navy">Localização</h3>
              <dl className="mt-2 space-y-2 text-sm">
                {property.address && <div><dt className="text-text-muted text-xs">Endereço</dt><dd className="text-navy font-medium">{property.address}</dd></div>}
                {property.state && <div><dt className="text-text-muted text-xs">Estado</dt><dd className="text-navy font-medium">{property.state}</dd></div>}
              </dl>
            </div>
            <div>
              <h3 className="text-sm font-bold text-navy">Operacional</h3>
              <dl className="mt-2 space-y-2 text-sm">
                {property.area && <div><dt className="text-text-muted text-xs">Área</dt><dd className="text-navy font-medium">{property.area}</dd></div>}
                {property.units && <div><dt className="text-text-muted text-xs">Unidades</dt><dd className="text-navy font-medium">{property.units}</dd></div>}
                {property.since && <div><dt className="text-text-muted text-xs">Desde</dt><dd className="text-navy font-medium">{property.since}</dd></div>}
                {property.description && <div><dt className="text-text-muted text-xs">Descrição</dt><dd className="text-text">{property.description}</dd></div>}
                {property.sharePointFolderUrl && (
                  <div>
                    <dt className="text-text-muted text-xs">Pasta de arquivos</dt>
                    <dd>
                      <a
                        href={property.sharePointFolderUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-medium text-brand-700 hover:underline break-all"
                      >
                        Abrir pasta de arquivos ↗
                      </a>
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
        </section>

        {/* Contatos — por último */}
        <PropertyContactsPanel propertyId={property.id} />
      </Container>

      <ConfirmDialog
        open={confirmDelete}
        title="Excluir empreendimento?"
        description={`"${property.name}" e todos os seus relatórios, documentos, atas e contatos serão removidos permanentemente. Esta ação não pode ser desfeita.`}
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
    </div>
  );
}
