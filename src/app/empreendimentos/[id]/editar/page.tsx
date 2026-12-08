"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import AdminGuard from "@/components/AdminGuard";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import PropertyForm, { type PropertyFormValues } from "@/components/PropertyForm";
import {
  apiFetch,
  clearSession,
  getSessionUser,
  isUnauthorized,
} from "@/lib/authClient";

function EditForm({ propertyId }: { propertyId: string }) {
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
  }, [propertyId, router]);

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 space-y-4 animate-pulse">
        <div className="h-10 bg-bg-soft rounded-xl" />
        <div className="h-10 bg-bg-soft rounded-xl" />
        <div className="h-10 bg-bg-soft rounded-xl" />
      </div>
    );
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

  useEffect(() => {
    if (!getSessionUser()) router.push("/login");
  }, [router]);

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-6 md:py-8 max-w-2xl">
        <div className="mb-6">
          <Eyebrow tone="brand">Edição</Eyebrow>
          <h1 className="text-2xl font-bold text-navy mt-1 tracking-tight">
            Editar empreendimento
          </h1>
          <p className="text-text-soft mt-1">
            Altere as informações do empreendimento. Só administradores podem editar.
          </p>
        </div>

        <AdminGuard>
          <EditForm propertyId={id} />
        </AdminGuard>
      </Container>
    </div>
  );
}
