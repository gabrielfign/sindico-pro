"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Button from "@/components/ui/Button";
import Card from "@/components/supervision/Card";
import Eyebrow from "@/components/ui/Eyebrow";
import SupervisionConfigEditor from "@/components/supervision/SupervisionConfigEditor";
import SupervisionReportView from "@/components/supervision/SupervisionReportView";
import { fieldClass, labelClass } from "@/components/supervision/fieldStyles";
import { apiFetch, getSessionUser } from "@/lib/authClient";
import { BRAND_REPORT_TYPES, printAsBrandPdf } from "@/lib/exportFileName";
import { formatDateBR, formatDateTimeBR } from "@/lib/formatDate";
import {
  shiftLabel,
  todayReportDate,
  type PublicLinkStatus,
  type SupervisionPayloadV2,
} from "@/lib/supervision";
import {
  defaultSupervisionTemplate,
  type SupervisionTemplate,
} from "@/lib/supervisionTemplate";

const CUSTOM_EMAIL = "__custom__";

type HistoryFilter = "last" | "7" | "30" | "all";

interface ContactRow {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface RequestRow {
  id: string;
  token: string;
  recipientEmail: string;
  recipientName?: string;
  reportDate: string;
  dateKey: string;
  expiresAt: string;
  submittedAt: string | null;
  createdAt: string;
  createdBy: { id: string; name: string };
  reportId: string | null;
  linkStatus: PublicLinkStatus;
}

interface ReportRow {
  id: string;
  reportDate: string;
  dateKey: string;
  shift: string;
  responsibleName: string;
  responsibleRole: string;
  responsibleTime: string;
  createdAt: string;
  recipientEmail: string;
  dispatchedBy: { id: string; name: string };
  attentionCount: number;
  highlights: { blockTitle: string; detail: string }[];
  payload: SupervisionPayloadV2;
  template: SupervisionTemplate;
  legacy?: boolean;
}

type DayStatus =
  | { kind: "sent" }
  | { kind: "pending"; request: RequestRow }
  | { kind: "expired"; request: RequestRow }
  | { kind: "none" };

interface DashboardData {
  recurring: { blockTitle: string; item: string; count: number }[];
  meters: { itemId: string; name: string; points: { date: string; value: number }[] }[];
}

function daysAgo(n: number) {
  const d = todayReportDate();
  d.setDate(d.getDate() - n);
  return d.getTime();
}

export default function SupervisionPage() {
  const router = useRouter();
  const params = useParams();
  const search = useSearchParams();
  const propertyId = params.id as string;

  const [propertyName, setPropertyName] = useState("");
  const [contacts, setContacts] = useState<ContactRow[]>([]);
  const [reports, setReports] = useState<ReportRow[]>([]);
  const [template, setTemplate] = useState<SupervisionTemplate>(
    defaultSupervisionTemplate()
  );
  const [dayStatus, setDayStatus] = useState<DayStatus>({ kind: "none" });
  const [dashboard, setDashboard] = useState<DashboardData>({
    recurring: [],
    meters: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [emailSource, setEmailSource] = useState("");
  const [customEmail, setCustomEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [dispatchNote, setDispatchNote] = useState("");
  const [lastFormUrl, setLastFormUrl] = useState("");
  const [mailto, setMailto] = useState("");
  const [historyFilter, setHistoryFilter] = useState<HistoryFilter>("30");
  const [showConfig, setShowConfig] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selectedContact = contacts.find((c) => String(c.id) === emailSource);
  const email =
    emailSource === CUSTOM_EMAIL
      ? customEmail
      : selectedContact?.email || "";
  const recipientName =
    emailSource === CUSTOM_EMAIL ? "" : selectedContact?.name || "";

  const load = async () => {
    const res = await apiFetch(`/api/properties/${propertyId}/supervision`);
    if (!res.ok) {
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      setError("Não foi possível carregar a supervisão.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setPropertyName(data.property?.name || "");
    setContacts(data.contacts || []);
    setReports(data.reports || []);
    if (data.template) setTemplate(data.template);
    if (data.dayStatus) setDayStatus(data.dayStatus);
    if (data.dashboard) setDashboard(data.dashboard);
    if (!emailSource) {
      const supervisors = (data.contacts || []).filter(
        (c: ContactRow) => c.role === "SUPERVISOR"
      );
      const pick = supervisors[0] || data.contacts?.[0];
      if (pick) setEmailSource(String(pick.id));
      else setEmailSource(CUSTOM_EMAIL);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!getSessionUser()) {
      router.push("/login");
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId]);

  useEffect(() => {
    const q = search.get("report");
    if (q) setSelectedId(q);
  }, [search]);

  const selected = reports.find((r) => r.id === selectedId) || null;

  const filteredReports = useMemo(() => {
    if (historyFilter === "last") return reports.slice(0, 1);
    if (historyFilter === "all") return reports;
    const cutoff = daysAgo(historyFilter === "7" ? 7 : 30);
    return reports.filter((r) => new Date(r.reportDate).getTime() >= cutoff);
  }, [reports, historyFilter]);

  const handleDispatch = async () => {
    setSending(true);
    setError("");
    setDispatchNote("");
    setLastFormUrl("");
    setMailto("");
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/supervision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recipientEmail: email, recipientName }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Não foi possível disparar o formulário.");
        return;
      }
      setLastFormUrl(data.formUrl || "");
      setMailto(data.mail?.mailto || "");
      if (data.mail?.ok) {
        setDispatchNote("E-mail enviado ao supervisor. O link vale 24 horas.");
      } else {
        setDispatchNote(
          data.mail?.message ||
            "O link foi gerado. Envie manualmente pelo botão abaixo."
        );
      }
      await load();
    } catch {
      setError("Erro de conexão ao disparar.");
    } finally {
      setSending(false);
    }
  };

  const dayLabel =
    dayStatus.kind === "sent"
      ? "Relatório do dia já enviado"
      : dayStatus.kind === "pending"
        ? "Relatório do dia pendente"
        : dayStatus.kind === "expired"
          ? "Link do dia expirado"
          : "Nenhum link enviado hoje";

  const dayTone =
    dayStatus.kind === "sent"
      ? "border-good/30 bg-good/10"
      : dayStatus.kind === "pending"
        ? "border-attention/30 bg-attention/10"
        : dayStatus.kind === "expired"
          ? "border-critical/30 bg-critical/10"
          : "border-bg-soft bg-bg-soft/40";

  return (
    <div className="min-h-screen bg-bg">
      <div className="no-print">
        {/* Cabeçalho NÃO fixo nesta página (como no original): rola junto. */}
        <Navbar sticky={false} />
      </div>
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print-sheet">
        <div className="no-print mb-6">
          <Link
            href={`/empreendimentos/${propertyId}`}
            className="text-xs font-semibold text-brand-700 hover:text-brand-600"
          >
            ← {propertyName || "Empreendimento"}
          </Link>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <Eyebrow>Acompanhamento operacional</Eyebrow>
              <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
                Supervisão
              </h1>
              <p className="text-sm text-text-soft mt-1">
                Dispare o formulário do dia. O relatório fica registrado aqui.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => setShowConfig((v) => !v)}
              >
                {showConfig ? "Fechar modelo" : "Configurar blocos"}
              </Button>
              {selected && (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() =>
                    printAsBrandPdf({
                      propertyName,
                      reportType: BRAND_REPORT_TYPES.SUPERVISION,
                      date: new Date(selected.reportDate),
                    })
                  }
                >
                  Imprimir / PDF
                </Button>
              )}
            </div>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-text-soft no-print">Carregando…</p>
        ) : (
          <>
            <div className="no-print space-y-6">
              {showConfig && (
                <SupervisionConfigEditor
                  propertyId={propertyId}
                  initial={template}
                  onSaved={setTemplate}
                />
              )}

              <Card>
                <Eyebrow>Encaminhar solicitação</Eyebrow>
                <h2 className="text-lg font-bold text-navy tracking-tight mt-1">
                  Relatório de hoje
                </h2>
                <p className="text-sm text-text-soft mt-1">
                  Data do relatório: {formatDateBR(todayReportDate())}. Novo
                  link a cada disparo, válido por 24 horas.
                </p>

                <div className={`mt-4 rounded-xl border px-4 py-3 ${dayTone}`}>
                  <p className="text-sm font-semibold text-navy">{dayLabel}</p>
                  {dayStatus.kind === "pending" && (
                    <p className="text-xs text-text-soft mt-1">
                      Enviado para {dayStatus.request.recipientEmail} · expira{" "}
                      {formatDateTimeBR(dayStatus.request.expiresAt)}
                    </p>
                  )}
                  {dayStatus.kind === "expired" && (
                    <p className="text-xs text-text-soft mt-1">
                      O link de {dayStatus.request.recipientEmail} expirou sem
                      preenchimento.
                    </p>
                  )}
                  {(dayStatus.kind === "pending" || dayStatus.kind === "expired") && (
                    <button
                      type="button"
                      className="mt-2 text-xs font-semibold text-brand-700"
                      disabled={sending}
                      onClick={() => void handleDispatch()}
                    >
                      Reenviar link
                    </button>
                  )}
                </div>

                <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                  <div>
                    <label className={labelClass} htmlFor="sup-email-source">
                      E-mail do supervisor
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <select
                        id="sup-email-source"
                        className={fieldClass}
                        value={emailSource}
                        onChange={(e) => setEmailSource(e.target.value)}
                      >
                        {contacts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} — {c.email}
                          </option>
                        ))}
                        <option value={CUSTOM_EMAIL}>E-mail não cadastrado</option>
                      </select>
                      {emailSource === CUSTOM_EMAIL && (
                        <input
                          className={fieldClass}
                          value={customEmail}
                          onChange={(e) => setCustomEmail(e.target.value)}
                          placeholder="supervisor@email.com"
                        />
                      )}
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="primary"
                    disabled={sending}
                    onClick={() => void handleDispatch()}
                  >
                    {sending ? "Enviando…" : "Encaminhar solicitação"}
                  </Button>
                </div>
                {dispatchNote && (
                  <p className="text-sm text-text mt-3">{dispatchNote}</p>
                )}
                {lastFormUrl && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      className="text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-100 px-2.5 py-1.5 rounded-lg"
                      onClick={() => void navigator.clipboard.writeText(lastFormUrl)}
                    >
                      Copiar link
                    </button>
                    {mailto && (
                      <a
                        href={mailto}
                        className="text-xs font-semibold text-graphite border border-bg-soft px-2.5 py-1.5 rounded-lg"
                      >
                        Abrir e-mail
                      </a>
                    )}
                  </div>
                )}
                {error && <p className="text-sm text-critical mt-3">{error}</p>}
              </Card>

              <Card>
                <Eyebrow>Painel</Eyebrow>
                <h2 className="text-lg font-bold text-navy tracking-tight mt-1">
                  Recorrência e consumo
                </h2>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">
                      Pontos de atenção recorrentes
                    </p>
                    {dashboard.recurring.length === 0 ? (
                      <p className="text-sm text-text-soft mt-2">
                        Ainda sem repetição de alertas.
                      </p>
                    ) : (
                      <ul className="mt-2 space-y-1.5">
                        {dashboard.recurring.map((row) => (
                          <li
                            key={`${row.blockTitle}-${row.item}`}
                            className="text-sm flex justify-between gap-2"
                          >
                            <span>
                              {row.blockTitle}
                              {row.item ? ` · ${row.item}` : ""}
                            </span>
                            <span className="tabular-nums font-bold text-navy">
                              {row.count}×
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">
                      Histórico de leituras
                    </p>
                    {dashboard.meters.length === 0 ? (
                      <p className="text-sm text-text-soft mt-2">
                        Sem leituras registradas ainda.
                      </p>
                    ) : (
                      <div className="mt-2 space-y-3">
                        {dashboard.meters.map((m) => (
                          <div key={m.itemId}>
                            <p className="text-sm font-semibold text-navy">{m.name}</p>
                            <p className="text-xs text-text-soft tabular-nums">
                              {m.points
                                .map((p) => `${formatDateBR(p.date)} ${p.value}`)
                                .join(" · ")}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </Card>

              <section>
                <div className="flex flex-wrap items-end justify-between gap-3 mb-3">
                  <div>
                    <Eyebrow>Histórico</Eyebrow>
                    <h2 className="text-lg font-bold text-navy tracking-tight mt-1">
                      Relatórios digitais
                    </h2>
                  </div>
                  <div className="min-w-[12rem]">
                    <label className={labelClass} htmlFor="hist-filter">
                      Período
                    </label>
                    <select
                      id="hist-filter"
                      className={fieldClass}
                      value={historyFilter}
                      onChange={(e) =>
                        setHistoryFilter(e.target.value as HistoryFilter)
                      }
                    >
                      <option value="last">Último relatório</option>
                      <option value="7">Últimos 7 dias</option>
                      <option value="30">Últimos 30 dias</option>
                      <option value="all">Todos</option>
                    </select>
                  </div>
                </div>
                {filteredReports.length === 0 ? (
                  <Card>
                    <p className="text-sm text-text-soft">
                      Nenhum relatório neste período. Encaminhe a primeira
                      solicitação.
                    </p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {filteredReports.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setSelectedId(r.id)}
                        className={`w-full text-left bg-white border rounded-2xl px-4 py-3 transition-all duration-300 ease-brand ${
                          selectedId === r.id
                            ? "border-brand-300 shadow-card"
                            : "border-bg-soft hover:border-brand-200/60"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-navy">
                            {formatDateBR(r.reportDate)} · {shiftLabel(r.shift)}
                          </p>
                          {r.attentionCount > 0 ? (
                            <span className="text-[11px] font-semibold text-attention">
                              {r.attentionCount} ponto
                              {r.attentionCount > 1 ? "s" : ""} de atenção
                            </span>
                          ) : (
                            <span className="text-[11px] font-semibold text-good">
                              Sem destaques
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-text-soft mt-1">
                          {r.responsibleName} · enviado {formatDateTimeBR(r.createdAt)}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </section>
            </div>

            {selected && (
              <div className="mt-8">
                <div className="no-print mb-4 flex items-center justify-between gap-2">
                  <h2 className="text-lg font-bold text-navy tracking-tight">
                    Relatório selecionado
                  </h2>
                  <Button
                    type="button"
                    variant="primary"
                    onClick={() =>
                      printAsBrandPdf({
                        propertyName,
                        reportType: BRAND_REPORT_TYPES.SUPERVISION,
                        date: new Date(selected.reportDate),
                      })
                    }
                  >
                    Baixar PDF
                  </Button>
                </div>
                <Card>
                  {selected.legacy ? (
                    <p className="text-sm text-text-soft">
                      Este relatório foi preenchido no modelo anterior. Os novos
                      relatórios passam a usar os blocos cadastrados neste
                      empreendimento.
                    </p>
                  ) : (
                    <SupervisionReportView
                      propertyName={propertyName}
                      reportDate={selected.reportDate}
                      shift={selected.shift}
                      responsibleName={selected.responsibleName}
                      responsibleRole={selected.responsibleRole}
                      responsibleTime={selected.responsibleTime}
                      submittedAt={selected.createdAt}
                      payload={selected.payload}
                      template={selected.template}
                    />
                  )}
                </Card>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
