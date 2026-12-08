"use client";

import Link from "next/link";
import AdminGuard from "@/components/AdminGuard";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import PropertyForm from "@/components/PropertyForm";

export default function NovoEmpreendimentoPage() {
  return (
    <div className="min-h-screen bg-bg">
      {/* Cabeçalho NÃO fixo nesta página (como no original): rola junto. */}
      <Navbar sticky={false} />

      <Container as="main" className="py-8 md:py-10 max-w-3xl">
        <nav className="flex items-center gap-2 text-sm text-text-soft mb-6">
          <Link
            href="/dashboard"
            className="hover:text-brand-700 transition-colors duration-300 ease-brand"
          >
            Início
          </Link>
          <span>/</span>
          <Link
            href="/empreendimentos"
            className="hover:text-brand-700 transition-colors duration-300 ease-brand"
          >
            Empreendimentos
          </Link>
          <span>/</span>
          <span className="text-navy font-medium">Novo empreendimento</span>
        </nav>

        <div className="mb-6">
          <Eyebrow tone="brand">Cadastro</Eyebrow>
          <h1 className="text-2xl font-bold text-navy mt-1 tracking-tight">
            Novo empreendimento
          </h1>
          <p className="text-text-soft text-sm mt-2">
            Cadastre um novo empreendimento na sua carteira e comece a
            gerenciar seus relatórios.
          </p>
        </div>

        <AdminGuard>
          <PropertyForm />
        </AdminGuard>
      </Container>
    </div>
  );
}
