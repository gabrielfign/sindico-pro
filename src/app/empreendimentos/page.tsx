"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import PropertyCard from "@/components/PropertyCard";
import BrazilUfMap from "@/components/empreendimentos/BrazilUfMap";
import {
  apiFetch,
  clearSession,
  getSessionUser,
  isUnauthorized,
} from "@/lib/authClient";

interface Property {
  id: string;
  name: string;
  address: string;
  state: string;
  type: string;
  area: string;
  units: string;
  since: string;
  highlighted?: boolean;
  _count?: { logs?: number; documents?: number };
}

const STATE_NAMES: Record<string, string> = {
  BA: "Bahia", CE: "Ceará", ES: "Espírito Santo", MG: "Minas Gerais",
  PR: "Paraná", RJ: "Rio de Janeiro", RS: "Rio Grande do Sul",
  SC: "Santa Catarina", SP: "São Paulo",
};

export default function EmpreendimentosPage() {
  const router = useRouter();
  const [properties, setProperties] = useState<Property[]>([]);
  const [loading, setLoading] = useState(true);
  /** Pulso por imóvel (feed): vencidas por propertyId — linha de status do card. */
  const [pulse, setPulse] = useState<Record<string, number>>({});
  const [stateFilter, setStateFilter] = useState("ALL");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [nameQuery, setNameQuery] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  useEffect(() => {
    if (!getSessionUser()) {
      router.push("/login");
      return;
    }
    // ?favoritos=1 abre o catálogo já filtrado (link da home).
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("favoritos") === "1") setFavoritesOnly(true);
    }

    apiFetch("/api/properties")
      .then((res) => {
        if (isUnauthorized(res)) {
          clearSession();
          router.replace("/login");
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((data) => {
        if (Array.isArray(data)) setProperties(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    // Pulso de demandas por imóvel (para a linha "em dia esta semana" do card).
    apiFetch("/api/me/feed")
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (d && Array.isArray(d.byProperty)) {
          const map: Record<string, number> = {};
          for (const row of d.byProperty) map[row.propertyId] = row.overdue ?? 0;
          setPulse(map);
        }
      })
      .catch(() => {});
  }, [router]);

  const handleToggleHighlight = async (propertyId: string, next: boolean) => {
    setProperties((prev) =>
      prev.map((p) => (p.id === propertyId ? { ...p, highlighted: next } : p))
    );
    try {
      const res = await apiFetch(`/api/me/favorites/${propertyId}`, {
        method: next ? "PUT" : "DELETE",
      });
      if (!res.ok) throw new Error("toggle failed");
    } catch {
      setProperties((prev) =>
        prev.map((p) =>
          p.id === propertyId ? { ...p, highlighted: !next } : p
        )
      );
    }
  };

  const favoriteCount = properties.filter((p) => p.highlighted).length;

  const states = Array.from(new Set(properties.map((p) => p.state))).sort();
  const types = Array.from(new Set(properties.map((p) => p.type))).sort();

  const q = nameQuery.trim().toLowerCase();
  const filtered = properties.filter((p) => {
    if (stateFilter !== "ALL" && p.state !== stateFilter) return false;
    if (typeFilter !== "ALL" && p.type !== typeFilter) return false;
    if (favoritesOnly && !p.highlighted) return false;
    if (q && !p.name.toLowerCase().includes(q) && !p.address.toLowerCase().includes(q))
      return false;
    return true;
  });

  const hasFilters = stateFilter !== "ALL" || typeFilter !== "ALL" || q !== "" || favoritesOnly;

  const grouped = filtered.reduce<Record<string, Property[]>>((acc, p) => {
    if (!acc[p.state]) acc[p.state] = [];
    acc[p.state].push(p);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-6 md:py-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="mb-4 flex items-center gap-1.5 text-xs">
          <Link href="/dashboard" className="font-medium text-brand-700 hover:text-brand-800 hover:underline">
            Início
          </Link>
          <span className="text-text-muted" aria-hidden>/</span>
          <span className="text-text-soft" aria-current="page">Empreendimentos</span>
        </nav>

        {/* Header */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="min-w-0 flex-1">
            <Eyebrow tone="brand">Catálogo</Eyebrow>
            <h1 className="text-2xl font-bold text-navy mt-1 tracking-tight">
              Todos os empreendimentos
            </h1>
            <p className="text-text-soft mt-1">
              {properties.length === 0
                ? "Nenhum empreendimento cadastrado ainda."
                : `${properties.length} empreendimento${properties.length !== 1 ? "s" : ""} sob gestão.`}
            </p>
          </div>
          <Link
            href="/empreendimentos/novo"
            className="inline-flex items-center justify-center gap-2 bg-brand-500 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand hover:bg-brand-600 hover:-translate-y-0.5 transition-all duration-300 ease-brand shrink-0 self-start"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Novo empreendimento
          </Link>
        </div>

        {/* Filters + map */}
        {properties.length > 0 && (
          <div className="mb-6 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 min-w-0">
              <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-4 space-y-3">
                <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-text-muted">
                  Filtros
                </p>
              {/* Search */}
              <div className="relative max-w-md">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Buscar por nome ou endereço..."
                  value={nameQuery}
                  onChange={(e) => setNameQuery(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-bg-soft bg-white text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg transition-all duration-300 ease-brand"
                />
              </div>

              {/* Favorites toggle */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setFavoritesOnly(!favoritesOnly)}
                  aria-pressed={favoritesOnly}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ease-brand ${favoritesOnly ? "bg-gold text-white shadow-card" : "bg-white text-text-soft border border-bg-soft hover:border-gold/40"}`}
                >
                  <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill={favoritesOnly ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9 2.9-6z" />
                  </svg>
                  Meus favoritos ({favoriteCount})
                </button>
              </div>

              {/* Type pills */}
              {types.length > 1 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-text-muted uppercase tracking-wider w-12 shrink-0">Tipo</span>
                  <button onClick={() => setTypeFilter("ALL")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ease-brand ${typeFilter === "ALL" ? "bg-graphite text-white shadow-card" : "bg-white text-text-soft border border-bg-soft hover:border-graphite/40"}`}>
                    Todos
                  </button>
                  {types.map((type) => (
                    <button key={type} onClick={() => setTypeFilter(type)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ease-brand ${typeFilter === type ? (type === "Comercial" ? "bg-brand-600 text-white" : "bg-moss text-white") : "bg-white text-text-soft border border-bg-soft"}`}>
                      {type} ({properties.filter((p) => p.type === type).length})
                    </button>
                  ))}
                </div>
              )}

              {/* State pills */}
              {states.length > 1 && (
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-semibold text-text-muted uppercase tracking-wider w-12 shrink-0">UF</span>
                  <button onClick={() => setStateFilter("ALL")} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ease-brand ${stateFilter === "ALL" ? "bg-brand-500 text-white" : "bg-white text-text-soft border border-bg-soft hover:border-brand-300"}`}>
                    Todos
                  </button>
                  {states.map((state) => (
                    <button key={state} onClick={() => setStateFilter(state === stateFilter ? "ALL" : state)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all duration-300 ease-brand ${stateFilter === state ? "bg-brand-500 text-white" : "bg-white text-text-soft border border-bg-soft hover:border-brand-300"}`}>
                      {state} ({properties.filter((p) => p.state === state).length})
                    </button>
                  ))}
                </div>
              )}

              {hasFilters && (
                <div className="flex items-center gap-3">
                  <span className="text-xs text-text-soft">
                    Mostrando <span className="font-semibold text-navy">{filtered.length}</span> de <span className="font-semibold text-navy">{properties.length}</span>
                  </span>
                  <button onClick={() => { setStateFilter("ALL"); setTypeFilter("ALL"); setNameQuery(""); setFavoritesOnly(false); }} className="text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline">
                    Limpar filtros
                  </button>
                </div>
              )}
              </div>
            </div>

            {/* Brazil map — click a UF to filter */}
            <div className="lg:col-span-8">
              <div className="bg-white rounded-2xl border border-bg-soft shadow-card p-3">
                <p className="text-[11px] font-semibold tracking-[0.14em] uppercase text-text-muted px-1 pt-1">
                  Filtrar por UF
                </p>
                <div className="h-[240px] lg:h-[300px]">
                  <BrazilUfMap
                    selectedUf={stateFilter}
                    onSelectUf={setStateFilter}
                    activeUfs={states}
                    className="h-full w-full"
                  />
                </div>
                {stateFilter !== "ALL" && (
                  <p className="text-xs text-text-soft px-1 pb-1">
                    Filtrando por <span className="font-semibold text-navy">{stateFilter}</span> — clique na UF novamente para limpar.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* List */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {[1, 2, 3, 4, 5, 6].map((i) => (
              <div key={i} className="bg-white rounded-2xl border border-bg-soft p-6 shadow-card animate-pulse h-44" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-bg-soft p-12 text-center shadow-card">
            <p className="text-text-soft text-lg">
              {properties.length === 0
                ? "Cadastre seu primeiro empreendimento para começar!"
                : "Nenhum empreendimento encontrado com os filtros selecionados."}
            </p>
            {properties.length === 0 && (
              <Link href="/empreendimentos/novo" className="inline-flex items-center gap-2 mt-4 bg-brand-500 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand hover:bg-brand-600 transition-all duration-300 ease-brand">
                Cadastrar empreendimento
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-8">
            {Object.keys(grouped).sort().map((state) => (
              <div key={state}>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs font-bold text-white bg-brand-500 px-2.5 py-1 rounded-md">{state}</span>
                  <h2 className="text-base font-semibold text-navy">{STATE_NAMES[state] || state}</h2>
                  <div className="flex-1 h-px bg-bg-soft" />
                  <span className="text-sm text-text-soft">{grouped[state].length}</span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {grouped[state].map((property) => (
                    <PropertyCard
                      key={property.id}
                      property={property}
                      overdue={pulse[property.id] ?? 0}
                      highlighted={!!property.highlighted}
                      onToggleHighlight={(next) =>
                        handleToggleHighlight(property.id, next)
                      }
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}
