"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AdminGuard from "@/components/AdminGuard";
import Navbar from "@/components/Navbar";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import {
  apiFetch,
  clearSession,
  getSessionUser,
  isUnauthorized,
} from "@/lib/authClient";

function EditForm({
  propertyId,
  onName,
}: {
  propertyId: string;
  onName: (name: string) => void;
}) {
  const router = useRouter();
  const [initial, setInitial] = useState<PropertyFormValues | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    apiFetch(`/api/properties/${propertyId}`)
      .then((res) => {
        if (isUnauthorized(res)) {
          clearSession();
          router.replace("/login");
          return null;
        }
        if (res.status === 404) {
          setNotFound(true);
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (data) {
          if (data.name) onName(data.name);
          setInitial({
            name: data.name ?? "",
            address: data.address ?? "",
            state: data.state ?? "RJ",
            type: data.type ?? "Comercial",
            area: data.area ?? "",
            units: data.units ?? "",
            since: data.since ?? "",
            description: data.description ?? "",
            sharePointFolderUrl: data.sharePointFolderUrl ?? "",
          });
        }
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [propertyId, router, onName]);

  if (loading) {
    return <div className="animate-pulse h-64 bg-bg-soft rounded-2xl" />;
  }

  if (notFound || !initial) {
    return (
      <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-8 text-center">
        <p className="text-lg text-text-soft">Empreendimento não encontrado.</p>
        <Link
          href="/empreendimentos"
          className="text-brand-700 font-medium mt-2 inline-block"
        >
          ← Voltar ao portfólio
        </Link>
      </div>
    );
  }

  return (
    <PropertyForm
      initial={initial}
      propertyId={propertyId}
      cancelHref={`/empreendimentos/${propertyId}`}
    />
  );
}

export default function EditarEmpreendimentoPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [name, setName] = useState("");

  useEffect(() => {
    if (!getSessionUser()) router.push("/login");
  }, [router]);

  return (
    <div className="min-h-screen bg-bg">
      {/* Cabeçalho NÃO fixo nesta página (como no original): rola junto. */}
      <Navbar sticky={false} />

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <nav className="flex items-center gap-2 text-sm text-text-soft mb-6">
          <Link
            href="/dashboard"
            className="hover:text-brand-600 transition-colors duration-300 ease-brand"
          >
            Início
          </Link>
          <span>/</span>
          <Link
            href={`/empreendimentos/${id}`}
            className="hover:text-brand-600 transition-colors duration-300 ease-brand"
          >
            {name || "Empreendimento"}
          </Link>
          <span>/</span>
          <span className="text-navy font-medium">Editar cadastro</span>
        </nav>

        <h1 className="text-2xl font-bold text-navy tracking-tight mb-1">
          Editar empreendimento
        </h1>
        <p className="text-text-soft text-sm mb-6">
          Atualize as informações cadastrais.
        </p>

        <AdminGuard>
          <EditForm propertyId={id} onName={setName} />
        </AdminGuard>
      </main>
    </div>
  );
}
