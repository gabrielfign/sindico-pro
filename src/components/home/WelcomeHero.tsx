"use client";

import Avatar from "@/components/ui/Avatar";
import Eyebrow from "@/components/ui/Eyebrow";
import DayRing from "@/components/home/DayRing";
import Pebbles from "@/components/home/Pebbles";
import { SessionUser } from "@/lib/authClient";
import { BRAND } from "@/lib/brand";

export interface DayProgress {
  done: number;
  pending: number;
  percent: number;
  doneToday: number;
}

interface WelcomeHeroProps {
  user: SessionUser | null;
  /** Botões de ação à direita da linha de título (ex.: Novo empreendimento). */
  actions?: React.ReactNode;
  /** Progresso do dia (anel + pedrinhas) — dados reais do feed. */
  dayProgress?: DayProgress | null;
}

function getGreetingEyebrow(date = new Date()): string {
  const h = date.getHours();
  if (h < 5) return "Boa madrugada";
  if (h < 12) return "Bom dia";
  if (h < 18) return "Boa tarde";
  return "Boa noite";
}

function splitDisplayName(name: string): { given: string; family: string } {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length <= 1) return { given: parts[0] || "", family: "" };
  return { given: parts[0], family: parts.slice(1).join(" ") };
}

function formatLongDate(date = new Date()): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "2-digit",
    month: "long",
  })
    .format(date)
    .replace(/^./, (c) => c.toUpperCase());
}

export default function WelcomeHero({
  user,
  actions,
  dayProgress,
}: WelcomeHeroProps) {
  const displayName = user?.name?.trim() || "Bem-vindo";
  const { given, family } = splitDisplayName(displayName);
  const greetingEyebrow = getGreetingEyebrow();
  const today = formatLongDate();
  const isAdmin =
    user?.currentOrgRole === "ADMIN" || user?.currentOrgRole === "OWNER";

  return (
    <section
      aria-label="Boas-vindas"
      className="relative overflow-hidden rounded-2xl border border-bg-soft bg-white shadow-card"
    >
      <div className="pointer-events-none absolute inset-0 opacity-50">
        <div className="absolute -top-20 -right-12 w-52 h-52 rounded-full bg-gradient-to-br from-brand-100/80 via-brand-50 to-transparent blur-3xl" />
        <div className="absolute -bottom-16 -left-10 w-40 h-40 rounded-full bg-gradient-to-tr from-navy/5 via-transparent to-transparent blur-2xl" />
      </div>
      <div
        className="pointer-events-none absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-brand-400 via-brand-500 to-brand-600"
        aria-hidden
      />

      <div className="relative pl-4 pr-3.5 py-2.5 md:pl-5 md:pr-4 md:py-3">
        <div className="flex items-start gap-3 md:gap-4 min-w-0">
          <div className="shrink-0">
            <Avatar
              name={user?.name}
              src={user?.avatarUrl}
              size="lg"
              ring
              className="!h-[72px] !w-[72px] !text-xl"
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <Eyebrow tone="brand">{greetingEyebrow}</Eyebrow>
              {isAdmin && (
                <span className="text-[9px] font-bold tracking-[0.14em] uppercase text-brand-700 bg-brand-50 border border-brand-200/60 px-1.5 py-0.5 rounded">
                  {user?.currentOrgRole}
                </span>
              )}
            </div>
            <h1 className="text-lg md:text-xl font-semibold text-ink leading-tight tracking-tight mt-0.5 truncate">
              {given}
              {family ? (
                <span className="text-brand-600"> {family}</span>
              ) : null}
            </h1>
            {/* Frase da marca — o itálico da tela (uma frase por tela). */}
            <p className="font-display italic text-sm text-text-soft mt-0.5">
              {BRAND.tagline}
            </p>
            <p className="text-[11px] text-text-soft mt-0.5 flex items-center gap-1.5 flex-wrap">
              <span>{today}</span>
              {user?.jobTitle && (
                <>
                  <span className="text-text-muted">·</span>
                  <span className="truncate">{user.jobTitle}</span>
                </>
              )}
            </p>
            {user?.email && (
              <p className="text-[11px] text-text-soft mt-0.5">
                {user.email}
              </p>
            )}
          </div>

          {dayProgress && (
            <div className="shrink-0 hidden sm:block">
              <DayRing
                percent={dayProgress.percent}
                done={dayProgress.done}
                pending={dayProgress.pending}
              />
            </div>
          )}
        </div>

        <div className="flex items-end justify-between gap-3 mt-3 flex-wrap">
          <div className="min-w-0">
            {dayProgress && <Pebbles doneToday={dayProgress.doneToday} />}
          </div>
          {actions && (
            <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              {actions}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
