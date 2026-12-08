"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import ManagementReportView from "@/components/ManagementReportView";
import PrepareReportEmailModal, {
  type ReportShareContext,
} from "@/components/PrepareReportEmailModal";
import Button from "@/components/ui/Button";
import {
  ManagementReportData,
  MONTHS_PT,
  monthLabel,
} from "@/lib/managementReport";
import { apiFetch, getSessionUser, SessionUser } from "@/lib/authClient";
import { buildManagementReportEmail } from "@/lib/reportEmail";
import { exporterFromSession } from "@/lib/reportShare";
import ConfirmDialog from "@/components/ui/ConfirmDialog";

interface ApiReport {
  id: string;
  referenceMonth: number;
  referenceYear: number;
  createdAt: string;
  updatedAt: string;
  data: ManagementReportData;
}

interface ApiProperty {
  id: string;
  name: string;
  address: string;
  state: string;
  type: string;
  area: string;
  units: string;
  since: string;
}

export default function ManagementReportPage() {
  const router = useRouter();
  const params = useParams();
  const [loading, setLoading] = useState(true);
  const [property, setProperty] = useState<ApiProperty | null>(null);
  const [reports, setReports] = useState<ApiReport[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    const session = getSessionUser();
    if (!session) {
      router.push("/login");
      return;
    }
    setSessionUser(session);
    setIsAdmin(
      session.currentOrgRole === "OWNER" || session.currentOrgRole === "ADMIN"
    );
    apiFetch(`/api/properties/${params.id}/management-reports`)
      .then((res) => {
        if (!res.ok) throw new Error("erro");
        return res.json();
      })
      .then((payload) => {
        setProperty(payload.property);
        setReports(payload.reports);
        if (payload.reports.length > 0) setSelectedId(payload.reports[0].id);
        setLoading(false);
      })
      .catch(() => {
        router.push(`/empreendimentos/${params.id}`);
      });
  }, [params.id, router]);

  const selected = useMemo(
    () => reports.find((r) => r.id === selectedId) || null,
    [reports, selectedId]
  );

  const periodLabel = selected
    ? monthLabel(selected.referenceMonth, selected.referenceYear)
    : "";

  const buildEmail = useCallback(
    () =>
      buildManagementReportEmail({
        propertyName: property?.name || "",
        periodLabel,
        occupancyRate: selected?.data.kpis.occupancyRate ?? 0,
        activeCompanies: selected?.data.kpis.activeCompanies ?? 0,
        realizedBRL: selected?.data.financial.realizedBRL || "—",
        deviationPct: selected?.data.financial.deviationPct || "—",
        recommendations: selected?.data.recommendations,
        senderName: sessionUser?.name || "",
      }),
    [property?.name, periodLabel, selected, sessionUser?.name]
  );

  const buildManagementSnapshot = useCallback(() => {
    if (!property || !selected) {
      throw new Error("Relatório não carregado.");
    }
    return {
      version: 1 as const,
      type: "management" as const,
      createdAt: new Date().toISOString(),
      property: {
        id: property.id,
        name: property.name,
        address: property.address,
      },
      periodLabel,
      reportTitle: "Relatório gerencial",
      exporter: exporterFromSession(sessionUser),
      payload: {
        reportId: selected.id,
        referenceMonth: selected.referenceMonth,
        referenceYear: selected.referenceYear,
        data: selected.data,
      },
    };
  }, [property, selected, periodLabel, sessionUser]);

  const managementShareContext = useMemo<ReportShareContext>(
    () => ({
      reportType: "management",
      filters: {
        reportId: selected?.id,
        monthKey: selected
          ? `${selected.referenceYear}-${String(selected.referenceMonth).padStart(2, "0")}`
          : null,
      },
      buildSnapshot: buildManagementSnapshot,
    }),
    [selected, buildManagementSnapshot]
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-6">
            <div className="h-8 bg-gray-200 rounded w-1/3" />
            <div className="h-32 bg-gray-100 rounded-2xl" />
            <div className="h-64 bg-gray-100 rounded-2xl" />
          </div>
        </main>
      </div>
    );
  }

  if (!property) return null;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-gray-500 mb-6">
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
          <span className="text-gray-900 font-medium">Relatório Gerencial</span>
        </nav>

        {/* Action bar */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 md:p-5 mb-6 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center">
              <svg
                className="w-5 h-5 text-brand-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 17v-6a2 2 0 012-2h2a2 2 0 012 2v6m-6 4h6a2 2 0 002-2V5a2 2 0 00-2-2h-6a2 2 0 00-2 2v14a2 2 0 002 2z"
                />
              </svg>
            </div>
            <div>
              <p className="text-xs text-gray-500 uppercase tracking-wider font-semibold">
                Relatório Gerencial Mensal
              </p>
              <h1 className="text-lg md:text-xl font-bold text-gray-900">
                {property.name}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {reports.length > 0 && (
              <select
                value={selectedId ?? ""}
                onChange={(e) => setSelectedId(e.target.value)}
                className="text-sm border border-gray-200 rounded-xl px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-400/30"
                aria-label="Mês de referência"
              >
                {reports.map((r) => (
                  <option key={r.id} value={r.id}>
                    {MONTHS_PT[r.referenceMonth - 1]}/{r.referenceYear}
                  </option>
                ))}
              </select>
            )}
            <Link
              href={`/empreendimentos/${property.id}/gerencial/novo`}
              className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-3 py-2 rounded-xl hover:bg-brand-100 transition-all duration-300 ease-brand"
            >
              + Novo mês
            </Link>
            {selected && (
              <Link
                href={`/empreendimentos/${property.id}/gerencial/${selected.id}/editar`}
                className="inline-flex items-center gap-2 text-xs font-semibold text-brand-700 bg-brand-50 border border-brand-200 px-3 py-2 rounded-xl hover:bg-brand-100 transition-all duration-300 ease-brand"
              >
                Editar
              </Link>
            )}
            {isAdmin && selected && (
              <button
                type="button"
                onClick={() => {
                  setDeleteError("");
                  setPendingDelete(true);
                }}
                className="inline-flex items-center gap-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-100 px-3 py-2 rounded-xl hover:bg-red-100"
              >
                Excluir
              </button>
            )}
            {selected && (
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
            )}
            {selected && (
              <a
                href={`/empreendimentos/${property.id}/gerencial/imprimir?month=${selected.referenceMonth}&year=${selected.referenceYear}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-xl font-semibold text-sm hover:bg-brand-600 focus:ring-4 focus:ring-brand-400/20 transition-all duration-300 ease-brand shadow-brand"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                  />
                </svg>
                Gerar Relatório
              </a>
            )}
          </div>
        </div>

        {!selected ? (
          <EmptyState
            propertyId={property.id}
            propertyName={property.name}
          />
        ) : (
          <ManagementReportView
            propertyName={property.name}
            data={selected.data}
            monthLabel={monthLabel(
              selected.referenceMonth,
              selected.referenceYear
            )}
          />
        )}
      </main>

      {selected && (
        <PrepareReportEmailModal
          open={emailOpen}
          onClose={() => setEmailOpen(false)}
          propertyId={property.id}
          eyebrow="Relatório gerencial"
          buildEmail={buildEmail}
          pdfHint="Anexe o PDF do relatório gerencial (Gerar Relatório) ou outros arquivos se precisar."
          shareContext={managementShareContext}
        />
      )}

      <ConfirmDialog
        open={pendingDelete && selected != null}
        title="Excluir relatório gerencial?"
        description={
          selected
            ? `O relatório de ${monthLabel(selected.referenceMonth, selected.referenceYear)} será removido.`
            : undefined
        }
        confirmLabel="Excluir"
        danger
        busy={deleting}
        error={deleteError}
        onConfirm={async () => {
          if (!selected) return;
          setDeleting(true);
          setDeleteError("");
          try {
            const res = await apiFetch(
              `/api/management-reports/${selected.id}`,
              { method: "DELETE" }
            );
            if (!res.ok) {
              setDeleteError("Erro ao excluir o relatório.");
              return;
            }
            const removedId = selected.id;
            const remaining = reports.filter((r) => r.id !== removedId);
            setReports(remaining);
            // Diferente da origem (que zerava a seleção): mostra o próximo
            // relatório mais recente, se houver.
            setSelectedId(remaining.length > 0 ? remaining[0].id : null);
            setPendingDelete(false);
          } finally {
            setDeleting(false);
          }
        }}
        onCancel={() => {
          if (!deleting) {
            setPendingDelete(false);
            setDeleteError("");
          }
        }}
      />
    </div>
  );
}

function EmptyState({
  propertyId,
  propertyName,
}: {
  propertyId: string;
  propertyName: string;
}) {
  return (
    <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-12 text-center">
      <div className="w-16 h-16 rounded-2xl bg-brand-50 border border-brand-100 mx-auto mb-4 flex items-center justify-center">
        <svg
          className="w-8 h-8 text-brand-500"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M9 17v-6a2 2 0 012-2h2a2 2 0 012 2v6m-6 4h6a2 2 0 002-2V5a2 2 0 00-2-2h-6a2 2 0 00-2 2v14a2 2 0 002 2z"
          />
        </svg>
      </div>
      <h2 className="text-lg font-semibold text-gray-900">
        Relatório gerencial ainda não disponível
      </h2>
      <p className="text-sm text-gray-500 mt-2 max-w-md mx-auto">
        O empreendimento <strong>{propertyName}</strong> ainda não possui um
        relatório mensal publicado. Crie o primeiro abaixo.
      </p>
      <Link
        href={`/empreendimentos/${propertyId}/gerencial/novo`}
        className="inline-flex mt-5 items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-xl font-semibold text-sm hover:bg-brand-600 transition-all duration-300 ease-brand shadow-brand"
      >
        + Criar relatório
      </Link>
    </div>
  );
}
