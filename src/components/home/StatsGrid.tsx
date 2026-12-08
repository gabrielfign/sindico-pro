"use client";

import Link from "next/link";
import Eyebrow from "@/components/ui/Eyebrow";

interface Stat {
  label: string;
  value: number | string;
  href: string;
  icon: React.ReactNode;
  color: string;
}

interface StatsGridProps {
  stats: Stat[];
  loading?: boolean;
}

export default function StatsGrid({ stats, loading }: StatsGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 rounded-2xl border border-bg-soft bg-white animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <section>
      <Eyebrow tone="brand">Visão geral</Eyebrow>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-2">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="group rounded-2xl border border-bg-soft bg-white shadow-card p-4 hover:shadow-lg hover:border-brand-200/60 hover:-translate-y-0.5 transition-all duration-300 ease-brand"
          >
            <div className="flex items-center justify-between">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center"
                style={{ backgroundColor: `${stat.color}15`, color: stat.color }}
              >
                {stat.icon}
              </span>
              <span className="text-2xl font-bold tabular-nums text-navy">
                {stat.value}
              </span>
            </div>
            <p className="text-xs font-medium text-text-soft mt-2 group-hover:text-navy transition-colors duration-300 ease-brand">
              {stat.label}
            </p>
          </Link>
        ))}
      </div>
    </section>
  );
}
