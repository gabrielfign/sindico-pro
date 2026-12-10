"use client";

import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import {
  apiFetch,
  clearSession,
  getSessionUser,
  isUnauthorized,
} from "@/lib/authClient";
import {
  STATUS_CONFIG,
  formatRelativeDue,
  type DemandStatus,
} from "@/lib/demand";
import { formatDateBR } from "@/lib/formatDate";

type BucketParam = "overdue" | "dueSoon" | "onTrack";

interface DemandRow {
  id: string;
  category: string;
  groupName: string;
  description: string | null;
  dueDate: string;
  status: DemandStatus;
  property: { id: string; name: string; state?: string | null };
  activityId: string;
}

interface DemandsResponse {
  usingFallback: boolean;
  favoriteCount: number;
  pending: {
    total: number;
    overdue: number;
    dueSoon: number;
    onTrack: number;
  };
  demands: DemandRow[];
}

const BUCKETS: {
  id: BucketParam;
  label: string;
  status: DemandStatus;
}[] = [
  { id: "overdue", label: "Pedindo atenção", status: "OVERDUE" },
  { id: "dueSoon", label: "Vencendo", status: "DUE_SOON" },
  { id: "onTrack", label: "Em prazo", status: "ON_TRACK" },
];

function parseBucket(raw: string | null): BucketParam {
  if (raw === "dueSoon" || raw === "onTrack" || raw === "overdue") return raw;
  return "overdue";
}

export default function DemandasPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-bg">
          <Navbar />
          <Container as="main" className="py-8">
            <div className="h-32 rounded-2xl bg-bg-soft/60 animate-pulse" />
          </Container>
        </div>
      }
    >
      <DemandasPageInner />
    </Suspense>
  );
}

function DemandasPageInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const status = parseBucket(searchParams.get("status"));

  const [data, setData] = useState<DemandsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const activeBucket = useMemo(
    () => BUCKETS.find((b) => b.id === status) || BUCKETS[0],
    [status]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/api/me/demands?status=${status}`);
      if (isUnauthorized(res)) {
        clearSession();
        router.replace("/login");
        return;
      }
      if (!res.ok) throw new Error("fail");
      const json = (await res.json()) as DemandsResponse;
      setData(json);
    } catch {
      setError("Não foi possível carregar as demandas.");
      setData(null);
    } finally {
      setLoading(false);
    }
  }, [router, status]);

  useEffect(() => {
    if (!getSessionUser()) {
      router.push("/login");
      return;
    }
    load();
  }, [load, router]);

  const setBucket = (id: BucketParam) => {
    router.replace(`/demandas?status=${id}`);
  };

  const countFor = (id: BucketParam) => {
    if (!data?.pending) return 0;
    if (id === "overdue") return data.pending.overdue;
    if (id === "dueSoon") return data.pending.dueSoon;
    return data.pending.onTrack;
  };

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <Container as="main" className="py-6 md:py-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <Eyebrow tone="brand">Briefing</Eyebrow>
            <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
              Demandas abertas · {activeBucket.label}
            </h1>
            <p className="text-sm text-text-soft mt-1">
              {data?.usingFallback
                ? "Escopo: portfólio (sem favoritos)"
                : `Escopo: ${data?.favoriteCount ?? "—"} favorito${
                    (data?.favoriteCount ?? 0) === 1 ? "" : "s"
                  }`}
              {!loading && data
                ? ` · ${data.demands.length} aberta${
                    data.demands.length === 1 ? "" : "s"
                  }`
                : null}
            </p>
          </div>
          <Link
            href="/dashboard"
            className="text-sm font-medium text-brand-700 hover:text-brand-800 transition-colors duration-300 ease-brand"
          >
            ← Voltar à home
          </Link>
        </div>

        <div className="flex flex-wrap gap-2">
          {BUCKETS.map((b) => {
            const active = b.id === status;
            const cfg = STATUS_CONFIG[b.status];
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => setBucket(b.id)}
                className={`inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-md border transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg ${
                  active
                    ? "border-transparent text-white shadow-card"
                    : "bg-white border-bg-soft text-text-soft hover:border-brand-200/60"
                }`}
                style={active ? { backgroundColor: cfg.color } : undefined}
              >
                {b.label}
                <span
                  className={`tabular-nums px-1.5 py-0.5 rounded ${
                    active ? "bg-white/20" : "bg-bg-soft text-text-muted"
                  }`}
                >
                  {loading ? "—" : countFor(b.id)}
                </span>
              </button>
            );
          })}
        </div>

        {error && (
          <p className="text-sm text-critical bg-red-50 border border-red-100 rounded-xl px-4 py-3">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-20 rounded-2xl bg-bg-soft/60 animate-pulse"
              />
            ))}
          </div>
        ) : !data || data.demands.length === 0 ? (
          <div className="bg-white border border-bg-soft rounded-2xl shadow-card p-8 text-center">
            <p className="text-sm text-text-soft">
              Tudo sob controle — nenhuma demanda neste filtro hoje.
            </p>
            <Link
              href="/dashboard"
              className="inline-block mt-3 text-sm font-semibold text-brand-700 hover:underline"
            >
              Voltar à home
            </Link>
          </div>
        ) : (
          <ul className="space-y-3">
            {data.demands.map((d) => {
              const cfg = STATUS_CONFIG[d.status] || STATUS_CONFIG.ON_TRACK;
              const title =
                d.description?.trim() ||
                d.category ||
                d.groupName ||
                "Demanda";
              return (
                <li key={d.id}>
                  <Link
                    href={`/empreendimentos/${d.property.id}`}
                    className="block bg-white border border-bg-soft rounded-2xl shadow-card p-4 md:p-5 hover:shadow-lg hover:border-brand-200/60 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-navy truncate">
                          {title}
                        </p>
                        <p className="text-xs text-text-soft mt-1">
                          <span className="font-medium text-graphite">
                            {d.property.name}
                          </span>
                          {d.property.state ? ` · ${d.property.state}` : ""}
                          {d.category ? ` · ${d.category}` : ""}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-md ${cfg.bgClass} ${cfg.textClass}`}
                      >
                        {cfg.label}
                      </span>
                    </div>
                    <p className="text-xs text-text-muted mt-2 tabular-nums">
                      Prazo {formatDateBR(d.dueDate)} ·{" "}
                      {formatRelativeDue(d.dueDate)}
                    </p>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Container>
    </div>
  );
}
