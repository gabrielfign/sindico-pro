"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { apiFetch } from "@/lib/authClient";

export interface PropertyFormValues {
  name: string;
  address: string;
  state: string;
  type: string;
  area: string;
  units: string;
  since: string;
  description: string;
  sharePointFolderUrl: string;
}

const STATES = [
  "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS",
  "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC",
  "SE", "SP", "TO",
];

const TYPES = ["Comercial", "Residencial", "Misto", "Industrial"];

const inputClass =
  "mt-1 w-full px-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg";

const labelClass =
  "text-xs font-semibold tracking-[0.18em] uppercase text-brand-600";

export default function PropertyForm({
  initial,
  propertyId,
  cancelHref = "/empreendimentos",
}: {
  initial?: Partial<PropertyFormValues>;
  propertyId?: string;
  cancelHref?: string;
}) {
  const router = useRouter();
  const isEdit = typeof propertyId === "string" && propertyId.length > 0;
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState<PropertyFormValues>({
    name: initial?.name ?? "",
    address: initial?.address ?? "",
    state: initial?.state ?? "RJ",
    type: initial?.type ?? "Comercial",
    area: initial?.area ?? "",
    units: initial?.units ?? "",
    since: initial?.since ?? "",
    description: initial?.description ?? "",
    sharePointFolderUrl: initial?.sharePointFolderUrl ?? "",
  });

  const set = (field: keyof PropertyFormValues, value: string) =>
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
      const res = await apiFetch(
        isEdit ? `/api/properties/${propertyId}` : "/api/properties",
        {
          method: isEdit ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(form),
        }
      );

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "Erro ao salvar empreendimento.");
        return;
      }

      const property = await res.json();
      router.push(`/empreendimentos/${property.id}`);
      router.refresh();
    } catch {
      setError("Algo não saiu como esperado. Nada foi perdido — tente novamente em um instante.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white rounded-2xl border border-bg-soft shadow-card p-6 space-y-5"
    >
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Título do cartão (levantamento visual §10): Informações básicas */}
      <div>
        <h2 className="text-base font-bold text-navy">Informações básicas</h2>
        <p className="text-sm text-text-soft mt-0.5">
          Preencha os dados do empreendimento.
        </p>
      </div>

      {/* Grade única em 2 colunas, na ordem do original (PropertyForm do
          SYNDIC-APP): Nome | Endereço, UF | Tipo, Área total (m²) |
          Unidades, Gestão desde sozinho na coluna esquerda. */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div>
          <label className={labelClass}>Nome do empreendimento *</label>
          <input
            type="text"
            value={form.name}
            onChange={(e) => set("name", e.target.value)}
            placeholder="Ed. Central Business Tower"
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className={labelClass}>Endereço *</label>
          <input
            type="text"
            value={form.address}
            onChange={(e) => set("address", e.target.value)}
            placeholder="Av. Rio Branco, 123 — Centro, Rio de Janeiro"
            className={inputClass}
            required
          />
        </div>

        <div>
          <label className={labelClass}>UF</label>
          <select
            value={form.state}
            onChange={(e) => set("state", e.target.value)}
            className={inputClass}
          >
            {STATES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Tipo</label>
          <select
            value={form.type}
            onChange={(e) => set("type", e.target.value)}
            className={inputClass}
          >
            {TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={labelClass}>Área total (m²)</label>
          <input
            type="text"
            value={form.area}
            onChange={(e) => set("area", e.target.value)}
            placeholder="15.000 m²"
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>Unidades</label>
          <input
            type="text"
            value={form.units}
            onChange={(e) => set("units", e.target.value)}
            placeholder="120 salas"
            className={inputClass}
          />
        </div>

        <div>
          <label className={labelClass}>Gestão desde</label>
          <input
            type="text"
            value={form.since}
            onChange={(e) => set("since", e.target.value)}
            placeholder="Jan/2024"
            className={inputClass}
          />
        </div>
      </div>

      {/* Description */}
      <div>
        <label className={labelClass}>Descrição</label>
        <textarea
          value={form.description}
          onChange={(e) => set("description", e.target.value)}
          placeholder="Observações gerais sobre o empreendimento..."
          rows={3}
          className={`${inputClass} resize-none`}
        />
      </div>

      {/* Pasta de arquivos (link externo opcional) */}
      <div>
        <label className={labelClass}>
          Link da pasta de arquivos (opcional)
        </label>
        <input
          type="url"
          value={form.sharePointFolderUrl}
          onChange={(e) => set("sharePointFolderUrl", e.target.value)}
          placeholder="https://… (link da pasta de arquivos deste empreendimento)"
          className={inputClass}
        />
        <span className="text-[11px] text-text-muted mt-1 block">
          Link externo para a pasta de arquivos do condomínio, se houver.
        </span>
      </div>

      {/* Rodapé (levantamento visual §10): Cancelar à esquerda, botão à direita. */}
      <div className="flex items-center justify-between pt-2">
        <Link
          href={cancelHref}
          className="text-sm font-medium text-text-soft hover:text-navy transition-colors duration-300 ease-brand"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-6 py-2.5 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand disabled:opacity-60 disabled:cursor-not-allowed"
        >
          {saving
            ? "Salvando..."
            : isEdit
              ? "Salvar alterações"
              : "Criar empreendimento"}
        </button>
      </div>
    </form>
  );
}
