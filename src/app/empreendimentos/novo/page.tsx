"use client";

import AdminGuard from "@/components/AdminGuard";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import PropertyForm from "@/components/PropertyForm";

export default function NovoEmpreendimentoPage() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-6 md:py-8 max-w-2xl">
        <div className="mb-6">
          <Eyebrow tone="brand">Novo cadastro</Eyebrow>
          <h1 className="text-2xl font-bold text-navy mt-1 tracking-tight">
            Cadastrar empreendimento
          </h1>
          <p className="text-text-soft mt-1">
            Preencha as informações básicas. Você poderá adicionar documentos, contatos e relatórios depois.
          </p>
        </div>

        <AdminGuard>
          <PropertyForm />
        </AdminGuard>
      </Container>
    </div>
  );
}
