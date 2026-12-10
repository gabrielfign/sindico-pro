"use client";

import type {
  ConsumptionSection,
  FinancialSummary,
  InvestmentsSection,
  KPIStats,
  MaintenanceSection,
  ManagementReportData,
  OverviewInfo,
  Recommendation,
  UtilitySeries,
} from "@/lib/managementReport";
import BrandMark from "@/components/BrandMark";

interface Props {
  data: ManagementReportData;
  monthLabel: string;
  propertyName: string;
  variant?: "screen" | "print";
}

const fmtInt = (n: number) => new Intl.NumberFormat("pt-BR").format(n);
const fmtPct = (n: number) =>
  `${n > 0 ? "+" : ""}${n.toFixed(1).replace(".", ",")}%`;
const fmtBRLShort = (n: number) => {
  if (n >= 1_000_000) return `R$ ${(n / 1_000_000).toFixed(2).replace(".", ",")}M`;
  if (n >= 1_000) return `R$ ${Math.round(n / 1000)}K`;
  return `R$ ${fmtInt(n)}`;
};

const recoIcon: Record<Recommendation["icon"], string> = {
  star: "★",
  warning: "!",
  check: "✓",
  leaf: "🌿",
  water: "💧",
  energy: "⚡",
};

const recoColor: Record<Recommendation["priority"], string> = {
  alta: "border-l-clay bg-clay-soft/40",
  media: "border-l-gold bg-gold-soft/40",
  baixa: "border-l-brand-500 bg-brand-50/40",
};

const priorityLabel: Record<Recommendation["priority"], string> = {
  alta: "Alta prioridade",
  media: "Média prioridade",
  baixa: "Informativa",
};

/**
 * Extrai ano e mês curto de um rótulo "Mês/AAAA" (ex.: "Fevereiro/2026"
 * → { year: 2026, monthShort: "Fev" }). A origem fixava 2025/2026 nos
 * títulos das seções; aqui os rótulos acompanham a competência do relatório.
 */
function parseMonthLabel(monthLabel: string): {
  year: number;
  monthShort: string;
} {
  const yearMatch = monthLabel.match(/(\d{4})\s*$/);
  const year = yearMatch ? Number(yearMatch[1]) : new Date().getFullYear();
  const monthName = monthLabel.split("/")[0]?.trim() ?? "";
  return { year, monthShort: monthName.slice(0, 3) };
}

/**
 * Fallbacks para seções ausentes no dado salvo. A origem quebrava aqui
 * (TypeError em `kpis.occupancyRate` quando `kpis` chegava
 * indefinido); aqui o layout pretendido é renderizado com zeros/estado
 * vazio em vez de quebrar.
 */
const EMPTY_KPIS: KPIStats = {
  occupancyRate: 0,
  activeCompanies: 0,
  dailyFixedPop: 0,
  dailyVisitors: 0,
  leasableAreaM2: 0,
  ordinaryBalanceBRL: 0,
  waterConsumptionM3: 0,
  waterSavingsPctYoY: 0,
};
const EMPTY_OVERVIEW: OverviewInfo = {
  location: "—",
  floors: "—",
  leasableArea: "—",
  heliport: "—",
  certification: "—",
  garage: "—",
};
const EMPTY_FINANCIAL: FinancialSummary = {
  realizedBRL: "—",
  deviationPct: "—",
  accumulatedSavingsBRL: "—",
  defaultsNote: "—",
  observations: "",
};
const EMPTY_UTILITY: UtilitySeries = {
  previous: 0,
  current: 0,
  changePct: 0,
};
const EMPTY_INVESTMENTS: InvestmentsSection = {
  completed: [],
  inProgress: [],
  totalInvestedBRL: "—",
};
const EMPTY_CONSUMPTION: ConsumptionSection = {
  water: EMPTY_UTILITY,
  energy: EMPTY_UTILITY,
  source: "—",
};
const EMPTY_MAINTENANCE: MaintenanceSection = {
  executed: [],
  scheduled2026: [],
};

export default function ManagementReportView({
  data,
  monthLabel,
  propertyName,
  variant = "screen",
}: Props) {
  const isPrint = variant === "print";
  const { year, monthShort } = parseMonthLabel(monthLabel);
  /** Seções com fallback — nunca quebra com dado parcial/ausente. */
  const kpis = data?.kpis ?? EMPTY_KPIS;
  const overview = data?.overview ?? EMPTY_OVERVIEW;
  const financial = data?.financial ?? EMPTY_FINANCIAL;
  const tenants = data?.tenants ?? [];
  const investments = data?.investments ?? EMPTY_INVESTMENTS;
  const consumption = data?.consumption ?? EMPTY_CONSUMPTION;
  const maintenance = data?.maintenance ?? EMPTY_MAINTENANCE;
  const recommendations = data?.recommendations ?? [];
  const hasKpis = !!data?.kpis;
  const sectionCard = isPrint
    ? "bg-white border border-gray-200 rounded-xl p-5 break-inside-avoid"
    : "bg-white border border-gray-100 rounded-2xl p-6 shadow-sm";

  const sectionTitle =
    "text-[11px] font-semibold uppercase tracking-[0.12em] text-gray-500";

  return (
    <div className={`space-y-6 ${isPrint ? "text-[13px]" : ""}`}>
      {/* Header banner */}
      <section
        className={`relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-500 to-brand-700 text-white ${
          isPrint ? "p-6" : "p-8"
        } break-inside-avoid`}
        style={{
          printColorAdjust: "exact",
          WebkitPrintColorAdjust: "exact",
        }}
      >
        <div className="absolute inset-0 opacity-10 pointer-events-none">
          <div className="absolute -top-12 -right-12 w-56 h-56 rounded-full bg-white/30 blur-3xl" />
          <div className="absolute -bottom-16 -left-10 w-64 h-64 rounded-full bg-white/20 blur-3xl" />
        </div>
        <div className="relative flex items-start gap-4">
          <BrandMark
            className={`shrink-0 shadow-lg ${isPrint ? "w-12 h-12" : "w-14 h-14"}`}
          />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.2em] text-brand-100/90 font-semibold">
              Relatório Gerencial Mensal
            </p>
            <h1 className="text-2xl md:text-3xl font-bold mt-1">{propertyName}</h1>
            <p className="mt-1 text-brand-50/90 text-sm">
              Competência: {monthLabel} • Elaborado pelo Parecer
            </p>
          </div>
        </div>
      </section>

      {/* Frase-resumo executiva — abre o relatório antes da tabela. */}
      <p className="font-display text-base md:text-lg text-ink leading-relaxed px-1">
        Em {monthLabel}, {propertyName} manteve{" "}
        {kpis.occupancyRate.toFixed(1).replace(".", ",")}% de ocupação, com{" "}
        {fmtInt(kpis.activeCompanies)} empresas ativas
        {hasKpis
          ? " — os indicadores do mês estão consolidados abaixo."
          : " — os indicadores do mês ainda não foram preenchidos."}
      </p>

      {/* KPIs Dashboard */}
      <section className={`${sectionCard}`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className={sectionTitle}>Dashboard — Indicadores do Mês</p>
            <h2 className="text-lg font-semibold text-gray-900 mt-0.5">
              Visão consolidada dos principais KPIs
            </h2>
          </div>
        </div>

        {!hasKpis && (
          <p className="text-xs text-[#8A6B2F] bg-gold-soft border border-gold/30 rounded-lg px-3 py-2 mb-4">
            Indicadores do mês ainda não preenchidos — os valores abaixo
            estão zerados.
          </p>
        )}

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <KPI
            title="Taxa de Ocupação"
            value={`${kpis.occupancyRate.toFixed(1).replace(".", ",")}%`}
            tone="good"
          />
          <KPI
            title="Empresas Ativas"
            value={fmtInt(kpis.activeCompanies)}
          />
          <KPI
            title="Pop. Fixa / Dia"
            value={fmtInt(kpis.dailyFixedPop)}
          />
          <KPI
            title="Visitantes / Dia"
            value={fmtInt(kpis.dailyVisitors)}
          />
          <KPI
            title="m² Locáveis"
            value={fmtInt(kpis.leasableAreaM2)}
          />
          <KPI
            title="Saldo Conta Ordinária"
            value={fmtBRLShort(kpis.ordinaryBalanceBRL)}
            tone="good"
          />
          <KPI
            title="Água Consumida"
            value={`${fmtInt(kpis.waterConsumptionM3)} m³`}
          />
          <KPI
            title="Econ. Água (YoY)"
            value={fmtPct(kpis.waterSavingsPctYoY)}
            tone={kpis.waterSavingsPctYoY < 0 ? "good" : "warn"}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Overview */}
        <section className={`${sectionCard} lg:col-span-2`}>
          <p className={sectionTitle}>Visão Geral do Empreendimento</p>
          <h2 className="text-lg font-semibold text-gray-900 mt-0.5 mb-4">
            {propertyName}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <InfoRow label="Localização" value={overview.location} />
            <InfoRow label="Andares" value={overview.floors} />
            <InfoRow label="Área Locável" value={overview.leasableArea} />
            <InfoRow label="Heliponto" value={overview.heliport} />
            <InfoRow label="Certificação" value={overview.certification} />
            <InfoRow label="Garagem" value={overview.garage} />
          </div>
        </section>

        {/* Financial */}
        <section className={`${sectionCard}`}>
          <p className={sectionTitle}>Financeiro — {monthLabel}</p>
          <h2 className="text-lg font-semibold text-gray-900 mt-0.5 mb-4">
            Previsto x Realizado
          </h2>
          <div className="space-y-3">
            <StatLine
              label="Realizado"
              value={financial.realizedBRL}
              tone="neutral"
            />
            <StatLine
              label="Desvio vs Previsto"
              value={financial.deviationPct}
              tone="good"
            />
            <StatLine
              label={`Economia Acum. ${year}`}
              value={financial.accumulatedSavingsBRL}
              tone="good"
            />
          </div>
          <div className="mt-4 p-3 rounded-lg bg-gold-soft border border-gold/30 text-[12px] text-[#6B5220]">
            <p className="font-semibold mb-1">Inadimplência</p>
            <p>{financial.defaultsNote}</p>
          </div>
          <p className="text-xs text-gray-500 mt-3">
            {financial.observations}
          </p>
        </section>
      </div>

      {/* Tenants */}
      <section className={sectionCard}>
        <p className={sectionTitle}>Locatários Ativos — Portfólio</p>
        <h2 className="text-lg font-semibold text-gray-900 mt-0.5 mb-4">
          Distribuição por andar
        </h2>
        <div className="overflow-hidden rounded-xl border border-gray-100">
          {tenants.length === 0 ? (
            <p className="text-sm text-gray-400 px-4 py-3">
              Nenhum locatário registrado.
            </p>
          ) : (
            tenants.map((t, i) => (
            <div
              key={`${t.floor}-${i}`}
              className={`flex items-center gap-4 px-4 py-2.5 ${
                i % 2 === 0 ? "bg-slate-50/70" : "bg-white"
              }`}
            >
              <span className="inline-flex items-center justify-center text-[11px] font-bold text-brand-700 bg-brand-50 border border-brand-200 rounded-md w-14 h-7 shrink-0">
                {t.floor}
              </span>
              <span className="text-sm text-gray-800">{t.names}</span>
            </div>
            ))
          )}
        </div>
      </section>

      {/* Investments */}
      <section className={sectionCard}>
        <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
          <div>
            <p className={sectionTitle}>Investimentos & Melhorias {year}</p>
            <h2 className="text-lg font-semibold text-gray-900 mt-0.5">
              Obras concluídas e em andamento
            </h2>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-gray-500 uppercase tracking-wider">
              Total Investido ({year})
            </p>
            <p className="text-2xl font-bold text-brand-600">
              {investments.totalInvestedBRL}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-sage/30 bg-sage-soft/40 p-4">
            <p className="text-xs font-semibold text-moss uppercase tracking-wide mb-3">
              Concluídos em {year}
            </p>
            <ul className="space-y-2">
              {investments.completed.length === 0 ? (
                <li className="text-sm text-gray-400">
                  Nenhum item registrado.
                </li>
              ) : (
                investments.completed.map((item, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex items-center gap-2 text-gray-800">
                    <span className="text-sage font-bold">✓</span>
                    {item.name}
                  </span>
                  <span className="font-semibold text-gray-900">
                    {item.value}
                  </span>
                </li>
                ))
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-brand-200 bg-brand-50/40 p-4">
            <p className="text-xs font-semibold text-brand-700 uppercase tracking-wide mb-3">
              Em andamento
            </p>
            <ul className="space-y-2">
              {investments.inProgress.length === 0 ? (
                <li className="text-sm text-gray-400">
                  Nenhum item registrado.
                </li>
              ) : (
                investments.inProgress.map((item, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between gap-3 text-sm"
                >
                  <span className="flex items-center gap-2 text-gray-800">
                    <span className="text-brand-600 font-bold">▸</span>
                    {item.name}
                  </span>
                  <span className="font-semibold text-gray-900">
                    {item.value}
                  </span>
                </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* Consumption */}
      <section className={sectionCard}>
        <p className={sectionTitle}>Consumos — Água & Energia</p>
        <h2 className="text-lg font-semibold text-gray-900 mt-0.5 mb-4">
          Comparativo {year - 1} x {year}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <UtilityCard
            title="Eficiência Hídrica"
            tone="good"
            previousLabel={`${monthShort}/${year - 1}`}
            previous={`${fmtInt(consumption.water.previous)} m³`}
            currentLabel={`${monthShort}/${year}`}
            current={`${fmtInt(consumption.water.current)} m³`}
            changePct={consumption.water.changePct}
            note={consumption.water.note}
            footer={
              consumption.water.savings
                ? `Economia estimada: ${consumption.water.savings}`
                : undefined
            }
          />
          <UtilityCard
            title="Energia Elétrica — Atenção"
            tone="warn"
            previousLabel={`${monthShort}/${year - 1}`}
            previous={`${fmtInt(consumption.energy.previous)} kWh`}
            currentLabel={`${monthShort}/${year}`}
            current={`${fmtInt(consumption.energy.current)} kWh`}
            changePct={consumption.energy.changePct}
            note={consumption.energy.note}
            footer={
              consumption.energy.costCurrent
                ? `Custo: ${consumption.energy.costPrevious} → ${consumption.energy.costCurrent}`
                : undefined
            }
          />
        </div>
        <p className="text-[11px] text-gray-400 mt-3">
          Fonte: {consumption.source}
        </p>
      </section>

      {/* Maintenance */}
      <section className={sectionCard}>
        <p className={sectionTitle}>Manutenções — {monthLabel}</p>
        <h2 className="text-lg font-semibold text-gray-900 mt-0.5 mb-4">
          Serviços executados e programação {year}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">
              Serviços Executados
            </p>
            <ul className="space-y-2 text-sm text-gray-800">
              {maintenance.executed.length === 0 ? (
                <li className="text-gray-400">Nenhum serviço registrado.</li>
              ) : (
                maintenance.executed.map((item, i) => (
                <li key={i} className="flex gap-2">
                  <span className="text-brand-500 font-bold">▸</span>
                  <span>{item}</span>
                </li>
                ))
              )}
            </ul>
          </div>

          <div className="rounded-xl border border-gray-200 p-4">
            <p className="text-xs font-semibold text-gray-700 uppercase tracking-wide mb-3">
              Programação {year}
            </p>
            <ul className="space-y-2 text-sm">
              {maintenance.scheduled2026.length === 0 ? (
                <li className="text-gray-400">
                  Nenhuma programação registrada.
                </li>
              ) : (
                maintenance.scheduled2026.map((item, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 py-1 border-b border-gray-100 last:border-b-0"
                >
                  <span className="inline-flex items-center shrink-0 text-[10px] font-bold text-brand-700 bg-brand-50 border border-brand-200 rounded-md px-2 py-1">
                    {item.when}
                  </span>
                  <span className="text-gray-800">{item.task}</span>
                </li>
                ))
              )}
            </ul>
          </div>
        </div>
      </section>

      {/* Recommendations */}
      <section className={sectionCard}>
        <p className={sectionTitle}>Recomendações Estratégicas — Parecer</p>
        <h2 className="text-lg font-semibold text-gray-900 mt-0.5 mb-4">
          Análise para o proprietário investidor
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {recommendations.length === 0 ? (
            <p className="text-sm text-gray-400">
              Nenhuma recomendação registrada.
            </p>
          ) : (
            recommendations.map((r, i) => (
            <div
              key={i}
              className={`border-l-4 rounded-r-xl p-4 ${recoColor[r.priority]}`}
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white border border-gray-200 text-base shrink-0">
                  {recoIcon[r.icon]}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="font-semibold text-gray-900 text-sm">
                      {r.title}
                    </h3>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                        r.priority === "alta"
                          ? "bg-red-100 text-red-700"
                          : r.priority === "media"
                          ? "bg-gold-soft text-[#8A6B2F]"
                          : "bg-brand-100 text-brand-800"
                      }`}
                    >
                      {priorityLabel[r.priority]}
                    </span>
                  </div>
                  <p className="text-[13px] text-gray-700 mt-1 leading-relaxed">
                    {r.description}
                  </p>
                </div>
              </div>
            </div>
            ))
          )}
        </div>
      </section>

      {/*
        Rodapé/assinatura: agora renderizado pelo componente
        ReportSignature externo (perfil do exportador + sistema Parecer).
      */}
    </div>
  );
}

function KPI({
  title,
  value,
  tone = "neutral",
}: {
  title: string;
  value: string;
  tone?: "neutral" | "good" | "warn";
}) {
  const color =
    tone === "good"
      ? "text-sage"
      : tone === "warn"
      ? "text-gold"
      : "text-gray-900";
  return (
    <div className="relative rounded-xl border border-gray-100 bg-gradient-to-b from-white to-slate-50/40 px-4 py-3 break-inside-avoid">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
        {title}
      </p>
      <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg bg-slate-50/60 border border-gray-100 px-3 py-2">
      <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
        {label}
      </p>
      <p className="text-sm text-gray-900 mt-0.5">{value}</p>
    </div>
  );
}

function StatLine({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "good";
}) {
  const color = tone === "good" ? "text-sage" : "text-gray-900";
  return (
    <div className="flex items-baseline justify-between gap-3 border-b border-dashed border-gray-200 pb-2 last:border-b-0 last:pb-0">
      <span className="text-xs text-gray-500">{label}</span>
      <span className={`text-lg font-bold ${color}`}>{value}</span>
    </div>
  );
}

function UtilityCard({
  title,
  tone,
  previousLabel,
  previous,
  currentLabel,
  current,
  changePct,
  note,
  footer,
}: {
  title: string;
  tone: "good" | "warn";
  previousLabel: string;
  previous: string;
  currentLabel: string;
  current: string;
  changePct: number;
  note?: string;
  footer?: string;
}) {
  const positive = changePct < 0; // reduction is positive
  const toneCls =
    tone === "good"
      ? "border-sage/30 bg-sage-soft/30"
      : "border-gold/30 bg-gold-soft/30";
  const pctCls =
    (tone === "good" && positive) || (tone !== "good" && positive)
      ? "text-sage"
      : "text-[#8A6B2F]";

  return (
    <div className={`rounded-xl border ${toneCls} p-4`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="font-semibold text-gray-900 text-sm">{title}</h3>
        <span className={`text-lg font-bold ${pctCls}`}>
          {fmtPct(changePct)}
        </span>
      </div>
      <div className="flex items-end gap-3 mt-3">
        <div className="flex-1">
          <p className="text-[10px] text-gray-500 uppercase tracking-wide">
            {previousLabel}
          </p>
          <p className="text-base font-semibold text-gray-700">{previous}</p>
        </div>
        <span className="text-gray-400 pb-1">→</span>
        <div className="flex-1">
          <p className="text-[10px] text-gray-500 uppercase tracking-wide">
            {currentLabel}
          </p>
          <p className="text-base font-bold text-gray-900">{current}</p>
        </div>
      </div>
      {note && <p className="text-xs text-gray-600 mt-3">{note}</p>}
      {footer && (
        <p className="text-[11px] text-gray-500 mt-2 italic">{footer}</p>
      )}
    </div>
  );
}
