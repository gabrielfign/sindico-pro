"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import WelcomeHero, { type DayProgress } from "@/components/home/WelcomeHero";
import TodayList, { type TodayDemand } from "@/components/home/TodayList";
import WatchPanel from "@/components/home/WatchPanel";
import StatsGrid from "@/components/home/StatsGrid";
import RecentActivity from "@/components/home/RecentActivity";
import OpsBrief from "@/components/home/OpsBrief";
import DraftsCard from "@/components/home/DraftsCard";
import DocsValidityCard, {
  type DocsValiditySnapshot,
} from "@/components/home/DocsValidityCard";
import HighlightsSection, {
  type HighlightProperty,
} from "@/components/home/HighlightsSection";
import {
  apiFetch,
  clearSession,
  getSessionUser,
  isUnauthorized,
  SessionUser,
} from "@/lib/authClient";

interface DashboardData {
  orgName: string;
  plan: string;
  trialDaysLeft: number | null;
  propertyCount: number;
  memberCount: number;
  reportCount: number;
  openDemands: number;
  favoriteCount: number;
  activities: {
    id: string;
    propertyId: string;
    propertyName: string;
    title: string;
    status: string;
    date: string;
    userName: string;
  }[];
}

interface FeedResponse {
  usingFallback: boolean;
  favoriteCount: number;
  pending: {
    total: number;
    overdue: number;
    dueSoon: number;
    onTrack: number;
  };
  dayProgress?: DayProgress | null;
  hotDemands?: TodayDemand[];
  byProperty?: { propertyId: string; overdue: number; dueSoon: number; onTrack: number }[];
  docsValidity?: DocsValiditySnapshot | null;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [properties, setProperties] = useState<HighlightProperty[]>([]);
  const [feed, setFeed] = useState<FeedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingProperties, setLoadingProperties] = useState(true);
  const [loadingFeed, setLoadingFeed] = useState(true);

  useEffect(() => {
    const session = getSessionUser();
    if (!session) {
      router.push("/login");
      return;
    }
    setUser(session);

    const handleUnauthorized = () => {
      clearSession();
      router.replace("/login");
    };

    apiFetch("/api/dashboard")
      .then((res) => {
        if (isUnauthorized(res)) {
          handleUnauthorized();
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((d: DashboardData | null) => {
        if (d) setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));

    apiFetch("/api/properties")
      .then((res) => {
        if (isUnauthorized(res)) {
          handleUnauthorized();
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((d) => {
        if (Array.isArray(d)) setProperties(d);
        setLoadingProperties(false);
      })
      .catch(() => setLoadingProperties(false));

    apiFetch("/api/me/feed")
      .then((res) => {
        if (isUnauthorized(res)) {
          handleUnauthorized();
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((d: FeedResponse | null) => {
        if (d && d.pending) setFeed(d);
        setLoadingFeed(false);
      })
      .catch(() => setLoadingFeed(false));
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
      apiFetch("/api/me/feed")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: FeedResponse | null) => {
          if (d?.pending) setFeed(d);
        })
        .catch(() => {});
    } catch {
      setProperties((prev) =>
        prev.map((p) =>
          p.id === propertyId ? { ...p, highlighted: !next } : p
        )
      );
    }
  };

  const highlightedCount = properties.filter((p) => p.highlighted).length;
  const favoriteCount = feed?.favoriteCount ?? highlightedCount;
  const showDocsCard = loadingFeed
    ? loadingProperties || highlightedCount > 0
    : favoriteCount > 0;

  // "De olho": visita de hoje (relatórios com data de hoje) e imóveis em dia.
  const todayKey = (() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  })();
  const isToday = (iso: string) => {
    const d = new Date(iso);
    return (
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}` === todayKey
    );
  };
  const todayVisitActivity = (data?.activities ?? []).find((a) =>
    isToday(a.date)
  );
  const todayVisit = todayVisitActivity
    ? {
        propertyName: todayVisitActivity.propertyName,
        title: todayVisitActivity.title,
      }
    : null;
  const pulseRows = feed?.byProperty ?? [];
  const propertiesOnTrack = pulseRows.filter((r) => r.overdue === 0).length;

  const stats = [
    {
      label: "Empreendimentos",
      value: data?.propertyCount ?? 0,
      href: "/empreendimentos",
      color: "#24333D",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
        </svg>
      ),
    },
    {
      label: "Relatórios",
      value: data?.reportCount ?? 0,
      href: "/empreendimentos",
      color: "#141F26",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      label: "Demandas abertas",
      value: data?.openDemands ?? 0,
      href: "/demandas",
      color: "#C07F57",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      ),
    },
    {
      label: "Favoritos",
      value: data?.favoriteCount ?? 0,
      href: "/empreendimentos?favoritos=1",
      color: "#24333D",
      icon: (
        <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4 6.1 20.5l1.2-6.5L2.5 9.4l6.6-.9 2.9-6z" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-3 md:py-4 space-y-2.5 md:space-y-3">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
          <Link href="/dashboard" className="font-medium text-brand-700 hover:text-brand-800 hover:underline">
            Início
          </Link>
          <span className="text-text-muted" aria-hidden>/</span>
          <span className="text-text-soft" aria-current="page">Hoje</span>
        </nav>

        {/* Trial banner (sem link p/ cobrança — a página ainda não existe) */}
        {data?.trialDaysLeft !== null && data?.trialDaysLeft !== undefined && (
          <div className="rounded-xl border border-brand-200 bg-brand-50/60 px-4 py-3 flex items-center gap-2">
            <span className="w-6 h-6 rounded-full bg-brand-400 text-white flex items-center justify-center text-xs font-bold shrink-0">
              {data.trialDaysLeft}
            </span>
            <p className="text-sm text-navy">
              <span className="font-semibold">
                {data.trialDaysLeft} dia{data.trialDaysLeft !== 1 ? "s" : ""}
              </span>{" "}
              restantes no trial gratuito
            </p>
          </div>
        )}

        {/* Row 1: Hoje — saudação, anel do dia, pedrinhas + ações */}
        <WelcomeHero
          user={user}
          dayProgress={feed?.dayProgress ?? null}
          actions={
            <>
              <Link
                href="/empreendimentos/novo"
                className="inline-flex items-center justify-center gap-2 bg-brand-500 text-white text-sm font-medium px-4 py-2.5 rounded-xl shadow-brand hover:bg-brand-600 hover:-translate-y-0.5 transition-all duration-300 ease-brand whitespace-nowrap"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Novo empreendimento
              </Link>
              <Link
                href="/demandas"
                className="inline-flex items-center justify-center gap-2 bg-white text-navy text-sm font-medium px-4 py-2.5 rounded-xl border border-bg-soft shadow-card hover:border-brand-300 hover:text-brand-700 transition-all duration-300 ease-brand whitespace-nowrap"
              >
                Ver demandas
              </Link>
            </>
          }
        />

        {/* Row 2: Para hoje + De olho */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-7 min-h-0">
            <TodayList
              demands={feed?.hotDemands ?? []}
              loading={loadingFeed}
            />
          </div>
          <div className="lg:col-span-5 min-h-0">
            <WatchPanel
              overdue={feed?.pending.overdue ?? 0}
              todayVisit={todayVisit}
              propertiesOnTrack={propertiesOnTrack}
              propertiesTotal={pulseRows.length}
              loading={loadingFeed}
            />
          </div>
        </div>

        {/* Stats */}
        <StatsGrid stats={stats} loading={loading} />

        {/* Row 2: 2 colunas (esquerda ~1/3 | direita ~2/3) — mesma ordem do original:
            esquerda: Rascunhos (a "Minha agenda" do original não existe aqui —
            dependia do Microsoft Graph, excluído pela decisão D1);
            direita: Pendências (OpsBrief), Vigência e Atividade recente empilhados */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
          <div className="lg:col-span-4 min-h-0">
            <DraftsCard />
          </div>
          <div className="lg:col-span-8 min-h-0 space-y-3">
            <OpsBrief
              pending={feed?.pending ?? null}
              loading={loadingFeed}
              fallback={feed?.usingFallback}
              favoriteCount={feed?.favoriteCount ?? highlightedCount}
            />
            {showDocsCard && (
              <DocsValidityCard
                snapshot={feed?.docsValidity ?? null}
                loading={loadingFeed}
                favoriteCount={favoriteCount}
              />
            )}
            <RecentActivity
              activities={data?.activities ?? []}
              loading={loading}
            />
          </div>
        </div>

        {/* Row 3: Favoritos (full width) */}
        <HighlightsSection
          properties={properties}
          loading={loadingProperties}
          onToggleHighlight={handleToggleHighlight}
        />
      </Container>
    </div>
  );
}
