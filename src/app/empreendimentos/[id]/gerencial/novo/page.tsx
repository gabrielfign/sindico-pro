"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import ManagementReportForm from "@/components/ManagementReportForm";
import { useEffect, useState } from "react";
import { apiFetch, getSessionUser } from "@/lib/authClient";

/**
 * Como na origem (`<AdminGuard requireAdmin={false}>`), criar o gerencial
 * é aberto a qualquer usuário autenticado — só a exclusão é restrita a
 * admin (na API e na UI da lista). Por isso não há AdminGuard aqui, só a
 * checagem de sessão.
 */
export default function NewManagementReportPage() {
  const params = useParams();
  const router = useRouter();
  const propertyId = String(params.id);
  const [propertyName, setPropertyName] = useState("");

  useEffect(() => {
    if (!getSessionUser()) {
      router.push("/login");
      return;
    }
    apiFetch(`/api/properties/${propertyId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((p) => {
        if (p?.name) setPropertyName(p.name);
      })
      .catch(() => {});
  }, [propertyId, router]);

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
            {propertyName || "Empreendimento"}
          </Link>
          <span>/</span>
          <Link
            href={`/empreendimentos/${propertyId}/gerencial`}
            className="hover:text-brand-600 transition-colors duration-300 ease-brand"
          >
            Relatório Gerencial
          </Link>
          <span>/</span>
          <span className="text-navy font-medium">Novo</span>
        </nav>

        <h1 className="text-2xl font-bold text-navy tracking-tight mb-1">
          Novo relatório gerencial
        </h1>
        <p className="text-text-soft text-sm mb-6">
          Preencha os dados consolidados do mês. Você poderá imprimir / gerar PDF
          depois de salvar.
        </p>

        <ManagementReportForm
          initialPropertyId={propertyId}
          lockedProperty={{
            id: propertyId,
            name: propertyName || "Empreendimento",
          }}
          cancelHref={`/empreendimentos/${propertyId}/gerencial`}
          successHref={`/empreendimentos/${propertyId}/gerencial`}
        />
      </main>
    </div>
  );
}
