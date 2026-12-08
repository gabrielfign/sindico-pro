"use client";

import { Suspense, useEffect, useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import ManagementReportView from "@/components/ManagementReportView";
import ReportSignature from "@/components/reports/ReportSignature";
import BrandMark from "@/components/BrandMark";
import {
  ManagementReportData,
  monthLabel,
} from "@/lib/managementReport";
import { apiFetch, getSessionUser, SessionUser } from "@/lib/authClient";
import {
  BRAND_REPORT_TYPES,
  printAsBrandPdf,
} from "@/lib/exportFileName";

interface ApiReport {
  id: string;
  referenceMonth: number;
  referenceYear: number;
  data: ManagementReportData;
}

function PrintPageInner() {
  const params = useParams();
  const search = useSearchParams();
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<ApiReport | null>(null);
  const [propertyName, setPropertyName] = useState<string>("");
  const [user, setUser] = useState<SessionUser | null>(null);

  useEffect(() => {
    setUser(getSessionUser());
    // Atualiza perfil em segundo plano (telefone/avatar atualizados).
    apiFetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        setUser(data);
      })
      .catch(() => {});

    apiFetch(`/api/properties/${params.id}/management-reports`)
      .then((r) => r.json())
      .then((payload) => {
        const m = Number(search.get("month"));
        const y = Number(search.get("year"));
        const chosen: ApiReport | null =
          payload.reports.find(
            (r: ApiReport) =>
              r.referenceMonth === m && r.referenceYear === y
          ) || payload.reports[0] || null;
        setReport(chosen);
        setPropertyName(payload.property.name);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [params.id, search]);

  useEffect(() => {
    if (!loading && report && propertyName) {
      const t = setTimeout(
        () =>
          printAsBrandPdf({
            propertyName,
            reportType: BRAND_REPORT_TYPES.MANAGEMENT,
          }),
        450
      );
      return () => clearTimeout(t);
    }
  }, [loading, report, propertyName]);

  if (loading) {
    return (
      <div className="min-h-screen grid place-items-center text-gray-500 text-sm">
        Preparando relatório...
      </div>
    );
  }

  if (!report) {
    return (
      <div className="min-h-screen grid place-items-center text-gray-500 text-sm">
        Relatório não encontrado.
      </div>
    );
  }

  return (
    <div className="bg-white min-h-screen">
      {/* Toolbar visible only on screen */}
      <div className="no-print sticky top-0 z-50 bg-white border-b border-gray-200">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BrandMark size="sm" />
            <span className="text-sm font-semibold text-gray-800">
              Pré-visualização do Relatório
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.close()}
              className="text-sm text-gray-500 hover:text-gray-800 px-3 py-2"
            >
              Fechar
            </button>
            <button
              onClick={() =>
                printAsBrandPdf({
                  propertyName,
                  reportType: BRAND_REPORT_TYPES.MANAGEMENT,
                })
              }
              className="inline-flex items-center gap-2 bg-brand-500 text-white px-4 py-2 rounded-xl font-semibold text-sm hover:bg-brand-600 transition-all"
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
              Imprimir / Salvar PDF
            </button>
          </div>
        </div>
      </div>

      <main className="print-sheet max-w-5xl mx-auto px-6 py-8">
        <ManagementReportView
          propertyName={propertyName}
          data={report.data}
          monthLabel={monthLabel(report.referenceMonth, report.referenceYear)}
          variant="print"
        />
        <ReportSignature
          user={user}
          reportTitle="Relatório Gerencial Mensal"
          reportSubtitle={`${propertyName} · ${monthLabel(
            report.referenceMonth,
            report.referenceYear
          )}`}
          variant="print"
        />
      </main>
    </div>
  );
}

export default function PrintPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen grid place-items-center text-gray-500 text-sm">
          Preparando relatório...
        </div>
      }
    >
      <PrintPageInner />
    </Suspense>
  );
}
