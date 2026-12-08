"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import ManagementReportForm from "@/components/ManagementReportForm";
import { apiFetch, getSessionUser } from "@/lib/authClient";
import { ManagementReportData, MONTHS_PT } from "@/lib/managementReport";

/**
 * Como na origem (`<AdminGuard requireAdmin={false}>`), editar o gerencial
 * é aberto a qualquer usuário autenticado — só a exclusão é restrita a
 * admin (na API e na UI da lista). Por isso não há AdminGuard aqui, só a
 * checagem de sessão.
 */
export default function EditManagementReportPage() {
  const params = useParams();
  const router = useRouter();
  const propertyId = String(params.id);
  const reportId = String(params.reportId);
  const [loaded, setLoaded] = useState<{
    propertyId: string;
    propertyName: string;
    referenceMonth: number;
    referenceYear: number;
    data: ManagementReportData;
  } | null>(null);

  useEffect(() => {
    if (!getSessionUser()) {
      router.push("/login");
      return;
    }
    apiFetch(`/api/management-reports/${reportId}`)
      .then((r) => {
        if (!r.ok) throw new Error("not found");
        return r.json();
      })
      .then(setLoaded)
      .catch(() => {
        router.push(`/empreendimentos/${propertyId}/gerencial`);
      });
  }, [reportId, propertyId, router]);

  const managementHref = `/empreendimentos/${propertyId}/gerencial`;

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <nav className="flex items-center gap-2 text-sm text-text-soft mb-6">
          <Link
            href="/dashboard"
            className="hover:text-brand-600 transition-colors duration-300 ease-brand"
          >
            Início
          </Link>
          <span>/</span>
          <Link
            href={`/empreendimentos/${propertyId}`}
            className="hover:text-brand-600 transition-colors duration-300 ease-brand"
          >
            {loaded?.propertyName || "Empreendimento"}
          </Link>
          <span>/</span>
          <Link
            href={managementHref}
            className="hover:text-brand-600 transition-colors duration-300 ease-brand"
          >
            Relatório Gerencial
          </Link>
          <span>/</span>
          <span className="text-navy font-medium">
            {loaded
              ? `${MONTHS_PT[loaded.referenceMonth - 1]}/${loaded.referenceYear}`
              : "Editar"}
          </span>
        </nav>

        <h1 className="text-2xl font-bold text-navy tracking-tight mb-1">
          Editar relatório gerencial
        </h1>
        <p className="text-text-soft text-sm mb-6">
          Atualize as informações consolidadas do mês.
        </p>

        {loaded ? (
          <ManagementReportForm
            reportId={reportId}
            initialMonth={loaded.referenceMonth}
            initialYear={loaded.referenceYear}
            initialData={loaded.data}
            lockedProperty={{
              id: loaded.propertyId,
              name: loaded.propertyName,
            }}
            cancelHref={managementHref}
            successHref={managementHref}
          />
        ) : (
          <div className="animate-pulse h-64 bg-bg-soft rounded-2xl" />
        )}
      </main>
    </div>
  );
}
