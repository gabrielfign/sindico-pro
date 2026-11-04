"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import WelcomeHero from "@/components/home/WelcomeHero";
import StatsGrid from "@/components/home/StatsGrid";
import RecentActivity from "@/components/home/RecentActivity";
import Eyebrow from "@/components/ui/Eyebrow";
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

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const session = getSessionUser();
    if (!session) {
      router.push("/login");
      return;
    }
    setUser(session);

    apiFetch("/api/dashboard")
      .then((res) => {
        if (isUnauthorized(res)) {
          clearSession();
          router.replace("/login");
          return null;
        }
        return res.ok ? res.json() : null;
      })
      .then((d: DashboardData | null) => {
        if (d) setData(d);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [router]);

  const stats = [
    {
      label: "Empreendimentos",
      value: data?.propertyCount ?? 0,
      href: "/empreendimentos",
      color: "#5f8636",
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
      color: "#0F1E2E",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
    },
    {
      label: "Membros da equipe",
      value: data?.memberCount ?? 0,
      href: "/settings",
      color: "#7aaa48",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      label: "Demandas abertas",
      value: "—",
      href: "/demandas",
      color: "#eab308",
      icon: (
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        </svg>
      ),
    },
  ];

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />

      <Container as="main" className="py-4 md:py-6 space-y-4">
        {/* Trial banner */}
        {data?.trialDaysLeft !== null && data?.trialDaysLeft !== undefined && (
          <div className="rounded-xl border border-apg-200 bg-apg-50/60 px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-6 h-6 rounded-full bg-apg-400 text-white flex items-center justify-center text-xs font-bold shrink-0">
                {data.trialDaysLeft}
              </span>
              <p className="text-sm text-navy">
                <span className="font-semibold">
                  {data.trialDaysLeft} dia{data.trialDaysLeft !== 1 ? "s" : ""}
                </span>{" "}
                restantes no trial gratuito
              </p>
            </div>
            <Link
              href="/settings/billing"
              className="shrink-0 text-xs font-semibold text-apg-700 hover:text-apg-800 border border-apg-300 bg-white px-3 py-1.5 rounded-lg hover:shadow-sm transition-all duration-300 ease-apg"
            >
              Fazer upgrade
            </Link>
          </div>
        )}

        {/* Welcome */}
        <WelcomeHero user={user} />

        {/* Stats */}
        <StatsGrid stats={stats} loading={loading} />

        {/* Quick actions + Activity */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Quick actions */}
          <div className="lg:col-span-4">
            <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4 h-full">
              <Eyebrow tone="apg">Ações rápidas</Eyebrow>
              <div className="mt-3 space-y-2">
                <Link
                  href="/empreendimentos/novo"
                  className="flex items-center gap-3 rounded-xl border border-bg-soft px-3 py-3 hover:border-apg-200/60 hover:bg-apg-50/30 transition-all duration-300 ease-apg group"
                >
                  <span className="w-9 h-9 rounded-lg bg-apg-50 border border-apg-100 flex items-center justify-center text-apg-600 group-hover:bg-apg-100 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy">Novo empreendimento</p>
                    <p className="text-[11px] text-text-soft">Cadastrar no portfólio</p>
                  </div>
                </Link>
                <Link
                  href="/empreendimentos"
                  className="flex items-center gap-3 rounded-xl border border-bg-soft px-3 py-3 hover:border-apg-200/60 hover:bg-apg-50/30 transition-all duration-300 ease-apg group"
                >
                  <span className="w-9 h-9 rounded-lg bg-sky-50 border border-sky-100 flex items-center justify-center text-sky-600 group-hover:bg-sky-100 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy">Ver empreendimentos</p>
                    <p className="text-[11px] text-text-soft">Acessar portfólio completo</p>
                  </div>
                </Link>
                <Link
                  href="/demandas"
                  className="flex items-center gap-3 rounded-xl border border-bg-soft px-3 py-3 hover:border-apg-200/60 hover:bg-apg-50/30 transition-all duration-300 ease-apg group"
                >
                  <span className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 group-hover:bg-amber-100 transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                    </svg>
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-navy">Board de demandas</p>
                    <p className="text-[11px] text-text-soft">Kanban de pendências</p>
                  </div>
                </Link>
              </div>
            </section>
          </div>

          {/* Recent activity */}
          <div className="lg:col-span-8">
            <RecentActivity
              activities={data?.activities ?? []}
              loading={loading}
            />
          </div>
        </div>
      </Container>
    </div>
  );
}
