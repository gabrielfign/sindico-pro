"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import { apiFetch, clearSession, getSessionUser, isUnauthorized } from "@/lib/authClient";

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
  contacts: { id: string; name: string; email: string; role: string }[];
  logs: {
    id: string;
    title: string;
    status: string;
    score: number;
    date: string;
    user: { name: string };
  }[];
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

const STATUS_COLORS: Record<string, string> = {
  Satisfatório: "bg-emerald-50 text-emerald-700 border-emerald-200",
  Atenção: "bg-amber-50 text-amber-700 border-amber-200",
  Crítico: "bg-red-50 text-red-700 border-red-200",
  Rascunho: "bg-bg-soft text-text-soft border-bg-soft",
};

export default function PropertyDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;
  const [property, setProperty] = useState<PropertyDetail | null>(null);
  const [loading, setLoading] = useState(true);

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
          <Link href="/empreendimentos" className="text-apg-700 font-medium mt-2 inline-block">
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
          <Link href="/empreendimentos" className="hover:text-apg-700 transition-colors">
            Empreendimentos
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
        </div>

        {/* Stats row */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-6">
          {[
            { label: "Relatórios", value: c.logs, icon: "📋" },
            { label: "Documentos", value: c.documents, icon: "📄" },
            { label: "Gerenciais", value: c.managementReports, icon: "📊" },
            { label: "Atas", value: c.atas, icon: "📝" },
            { label: "Supervisões", value: c.supervisionRequests, icon: "🔍" },
          ].map((s) => (
            <div key={s.label} className="rounded-xl border border-bg-soft bg-white shadow-card p-3 text-center">
              <p className="text-2xl font-bold tabular-nums text-navy">{s.value}</p>
              <p className="text-[11px] text-text-soft mt-0.5">{s.label}</p>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Info card */}
          <div className="lg:col-span-4">
            <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4">
              <Eyebrow tone="apg">Informações</Eyebrow>
              <dl className="mt-3 space-y-2 text-sm">
                {property.area && <div><dt className="text-text-muted text-xs">Área</dt><dd className="text-navy font-medium">{property.area}</dd></div>}
                {property.units && <div><dt className="text-text-muted text-xs">Unidades</dt><dd className="text-navy font-medium">{property.units}</dd></div>}
                {property.since && <div><dt className="text-text-muted text-xs">Desde</dt><dd className="text-navy font-medium">{property.since}</dd></div>}
                {property.description && <div><dt className="text-text-muted text-xs">Descrição</dt><dd className="text-text">{property.description}</dd></div>}
              </dl>

              {/* Contacts */}
              {property.contacts.length > 0 && (
                <div className="mt-4 pt-4 border-t border-bg-soft">
                  <Eyebrow tone="apg">Contatos</Eyebrow>
                  <ul className="mt-2 space-y-1.5">
                    {property.contacts.map((c) => (
                      <li key={c.id} className="text-sm">
                        <span className="font-medium text-navy">{c.name}</span>
                        <span className="text-text-muted text-xs ml-1.5">({c.role})</span>
                        <p className="text-xs text-text-soft">{c.email}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>

          {/* Recent logs */}
          <div className="lg:col-span-8">
            <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4">
              <div className="flex items-center justify-between">
                <Eyebrow tone="apg">Últimos relatórios</Eyebrow>
              </div>

              {property.logs.length === 0 ? (
                <p className="mt-4 text-sm text-text-soft italic">
                  Nenhum relatório registrado ainda.
                </p>
              ) : (
                <ul className="mt-3 space-y-1.5">
                  {property.logs.map((log) => (
                    <li
                      key={log.id}
                      className="flex items-center gap-3 rounded-lg border border-bg-soft px-3 py-2.5"
                    >
                      <div className="w-10 h-10 rounded-xl bg-apg-50 border border-apg-100 flex items-center justify-center font-bold text-apg-700 text-sm tabular-nums shrink-0">
                        {log.score}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-navy truncate">
                          {log.title || "Relatório de vistoria"}
                        </p>
                        <p className="text-[11px] text-text-soft">
                          {log.user.name.split(" ")[0]} · {formatDateBR(log.date)}
                        </p>
                      </div>
                      <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border shrink-0 ${STATUS_COLORS[log.status] || "bg-bg-soft text-text-soft border-bg-soft"}`}>
                        {log.status}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </div>
      </Container>
    </div>
  );
}
