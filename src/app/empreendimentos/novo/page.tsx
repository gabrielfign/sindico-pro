"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import { apiFetch } from "@/lib/authClient";

const STATES = [
  "AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT",
  "PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO",
];

const TYPES = ["Comercial", "Residencial", "Misto", "Industrial"];

export default function NovoEmpreendimentoPage() {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    name: "",
    address: "",
    state: "RJ",
    type: "Comercial",
    area: "",
    units: "",
    since: "",
    description: "",
  });

  const set = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");

    if (!form.name.trim() || !form.address.trim()) {
      setError("Nome e endereço são obrigatórios.");
      return;
    }

    setSaving(true);
    try {
      const res = await apiFetch("/api/properties", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (!res.ok) {
        const data = await res.json();
        setError(data.error || "Erro ao criar empreendimento.");
        return;
      }

      const property = await res.json();
      router.push(`/empreendimentos/${property.id}`);
    } catch {
      setError("Erro de conexão. Tente novamente.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-6 md:py-8 max-w-2xl">
        <div className="mb-6">
          <Eyebrow tone="apg">Novo cadastro</Eyebrow>
          <h1 className="text-2xl font-bold text-navy mt-1 tracking-tight">
            Cadastrar empreendimento
          </h1>
          <p className="text-text-soft mt-1">
            Preencha as informações básicas. Você poderá adicionar documentos, contatos e relatórios depois.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 space-y-5"
        >
          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
              Nome do empreendimento *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Ed. Central Business Tower"
              className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              required
            />
          </div>

          {/* Address */}
          <div>
            <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
              Endereço *
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => set("address", e.target.value)}
              placeholder="Av. Rio Branco, 123 — Centro, Rio de Janeiro"
              className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              required
            />
          </div>

          {/* State + Type */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
                UF
              </label>
              <select
                value={form.state}
                onChange={(e) => set("state", e.target.value)}
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                {STATES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
                Tipo
              </label>
              <select
                value={form.type}
                onChange={(e) => set("type", e.target.value)}
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              >
                {TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Area + Units + Since */}
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
                Área
              </label>
              <input
                type="text"
                value={form.area}
                onChange={(e) => set("area", e.target.value)}
                placeholder="15.000 m²"
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
                Unidades
              </label>
              <input
                type="text"
                value={form.units}
                onChange={(e) => set("units", e.target.value)}
                placeholder="120 salas"
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              />
            </div>
            <div>
              <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
                Desde
              </label>
              <input
                type="text"
                value={form.since}
                onChange={(e) => set("since", e.target.value)}
                placeholder="Jan/2024"
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-semibold tracking-[0.18em] uppercase text-apg-600">
              Descrição
            </label>
            <textarea
              value={form.description}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Observações gerais sobre o empreendimento..."
              rows={3}
              className="mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm resize-none focus:outline-none focus-visible:ring-2 focus-visible:ring-apg-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              onClick={() => router.back()}
              className="text-sm font-medium text-text-soft hover:text-navy transition-colors duration-300 ease-apg"
            >
              ← Voltar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 bg-apg-500 hover:bg-apg-600 text-white text-sm font-medium px-6 py-2.5 rounded-xl shadow-apg hover:-translate-y-0.5 transition-all duration-300 ease-apg disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {saving ? "Salvando..." : "Criar empreendimento"}
            </button>
          </div>
        </form>
      </Container>
    </div>
  );
}
