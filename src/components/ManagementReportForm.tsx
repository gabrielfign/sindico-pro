"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/authClient";
import {
  ManagementReportData,
  MONTHS_PT,
  Recommendation,
  InvestmentItem,
  ScheduledMaintenance,
} from "@/lib/managementReport";
import { blankReport } from "@/lib/reportDefaults";

interface PropertyOpt {
  id: string;
  name: string;
  state: string;
}

interface PrevReport {
  id: string;
  referenceMonth: number;
  referenceYear: number;
  data: ManagementReportData;
}

interface Props {
  reportId?: string;
  initialPropertyId?: string;
  initialMonth?: number;
  initialYear?: number;
  initialData?: ManagementReportData;
  lockedProperty?: { id: string; name: string };
  cancelHref?: string;
  successHref?: string;
}

export default function ManagementReportForm({
  reportId,
  initialPropertyId,
  initialMonth,
  initialYear,
  initialData,
  lockedProperty,
  cancelHref = "/empreendimentos",
  successHref = "/empreendimentos",
}: Props) {
  const router = useRouter();
  const isEdit = typeof reportId === "string";
  const now = new Date();
  const [propertyId, setPropertyId] = useState<string | undefined>(
    initialPropertyId || lockedProperty?.id
  );
  const [month, setMonth] = useState<number>(initialMonth ?? now.getMonth() + 1);
  const [year, setYear] = useState<number>(initialYear ?? now.getFullYear());
  const [data, setData] = useState<ManagementReportData>(
    initialData ?? blankReport
  );
  const [properties, setProperties] = useState<PropertyOpt[]>([]);
  const [prevReports, setPrevReports] = useState<PrevReport[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (lockedProperty) return;
    apiFetch("/api/properties")
      .then((r) => r.json())
      .then((rows) => {
        if (Array.isArray(rows)) setProperties(rows);
      })
      .catch(() => setProperties([]));
  }, [lockedProperty]);

  // Quando o empreendimento selecionado mudar, busca os relatórios existentes dele
  useEffect(() => {
    if (!propertyId) {
      setPrevReports([]);
      return;
    }
    apiFetch(`/api/properties/${propertyId}/management-reports`)
      .then((r) => (r.ok ? r.json() : { reports: [] }))
      .then((payload) => setPrevReports(payload.reports ?? []))
      .catch(() => setPrevReports([]));
  }, [propertyId]);

  // Último relatório salvo do empreendimento antes da competência em criação
  const lastReport = useMemo<PrevReport | null>(() => {
    if (isEdit) return null;
    const targetPeriod = year * 12 + month;
    const candidates = prevReports
      .filter((r) => r.referenceYear * 12 + r.referenceMonth < targetPeriod)
      .sort(
        (a, b) =>
          b.referenceYear * 12 +
          b.referenceMonth -
          (a.referenceYear * 12 + a.referenceMonth)
      );
    return candidates[0] ?? null;
  }, [prevReports, month, year, isEdit]);

  const yearOptions = useMemo(() => {
    const y = new Date().getFullYear();
    return [y - 1, y, y + 1, y + 2];
  }, []);

  const update = <K extends keyof ManagementReportData>(
    key: K,
    value: ManagementReportData[K]
  ) => setData((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!propertyId) {
      setError("Selecione um empreendimento.");
      return;
    }
    setSubmitting(true);
    try {
      const url = isEdit
        ? `/api/management-reports/${reportId}`
        : `/api/properties/${propertyId}/management-reports`;
      const method = isEdit ? "PATCH" : "POST";
      const res = await apiFetch(url, {
        method,
        body: JSON.stringify({
          referenceMonth: month,
          referenceYear: year,
          data,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Erro ao salvar.");
        return;
      }
      router.push(successHref);
      router.refresh();
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Cabeçalho */}
      <Section title="Cabeçalho">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Empreendimento" required>
            {lockedProperty ? (
              <input className="input" value={lockedProperty.name} disabled />
            ) : (
              <select
                value={propertyId ?? ""}
                onChange={(e) => setPropertyId(e.target.value || undefined)}
                className="input"
                required
              >
                <option value="">Selecione...</option>
                {properties.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — {p.state}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Mês de referência" required>
            <select
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="input"
            >
              {MONTHS_PT.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ano de referência" required>
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="input"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </Field>
        </div>

        {!isEdit && lastReport && (
          <div className="mt-3">
            <button
              type="button"
              onClick={() => setData(structuredClone(lastReport.data))}
              className="text-xs text-brand-700 font-medium hover:underline"
            >
              Pré-preencher com o último relatório (
              {MONTHS_PT[lastReport.referenceMonth - 1]}/
              {lastReport.referenceYear})
            </button>
          </div>
        )}
      </Section>

      {/* KPIs */}
      <Section title="Dashboard — Indicadores do mês">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <NumField
            label="Taxa de Ocupação (%)"
            value={data.kpis.occupancyRate}
            onChange={(v) =>
              update("kpis", { ...data.kpis, occupancyRate: v })
            }
          />
          <NumField
            label="Empresas Ativas"
            value={data.kpis.activeCompanies}
            onChange={(v) =>
              update("kpis", { ...data.kpis, activeCompanies: v })
            }
          />
          <NumField
            label="Pop. Fixa / Dia"
            value={data.kpis.dailyFixedPop}
            onChange={(v) => update("kpis", { ...data.kpis, dailyFixedPop: v })}
          />
          <NumField
            label="Visitantes / Dia"
            value={data.kpis.dailyVisitors}
            onChange={(v) =>
              update("kpis", { ...data.kpis, dailyVisitors: v })
            }
          />
          <NumField
            label="m² Locáveis"
            value={data.kpis.leasableAreaM2}
            onChange={(v) =>
              update("kpis", { ...data.kpis, leasableAreaM2: v })
            }
          />
          <NumField
            label="Saldo Conta Ordinária (R$)"
            value={data.kpis.ordinaryBalanceBRL}
            onChange={(v) =>
              update("kpis", { ...data.kpis, ordinaryBalanceBRL: v })
            }
          />
          <NumField
            label="Água consumida (m³)"
            value={data.kpis.waterConsumptionM3}
            onChange={(v) =>
              update("kpis", { ...data.kpis, waterConsumptionM3: v })
            }
          />
          <NumField
            label="Econ. água YoY (%)"
            value={data.kpis.waterSavingsPctYoY}
            onChange={(v) =>
              update("kpis", { ...data.kpis, waterSavingsPctYoY: v })
            }
            hint="Negativo = economia"
          />
        </div>
      </Section>

      {/* Visão Geral */}
      <Section title="Visão Geral do Empreendimento">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Localização">
            <input
              className="input"
              value={data.overview.location}
              onChange={(e) =>
                update("overview", {
                  ...data.overview,
                  location: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Andares">
            <input
              className="input"
              value={data.overview.floors}
              onChange={(e) =>
                update("overview", {
                  ...data.overview,
                  floors: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Área Locável">
            <input
              className="input"
              value={data.overview.leasableArea}
              onChange={(e) =>
                update("overview", {
                  ...data.overview,
                  leasableArea: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Heliponto">
            <input
              className="input"
              value={data.overview.heliport}
              onChange={(e) =>
                update("overview", {
                  ...data.overview,
                  heliport: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Certificação">
            <input
              className="input"
              value={data.overview.certification}
              onChange={(e) =>
                update("overview", {
                  ...data.overview,
                  certification: e.target.value,
                })
              }
            />
          </Field>
          <Field label="Garagem">
            <input
              className="input"
              value={data.overview.garage}
              onChange={(e) =>
                update("overview", {
                  ...data.overview,
                  garage: e.target.value,
                })
              }
            />
          </Field>
        </div>
      </Section>

      {/* Locatários */}
      <Section
        title="Locatários por andar"
        action={
          <AddButton
            onClick={() =>
              update("tenants", [...data.tenants, { floor: "", names: "" }])
            }
            label="+ Andar"
          />
        }
      >
        <ListEditor
          items={data.tenants}
          onChange={(items) => update("tenants", items)}
          render={(t, i, change) => (
            <div className="grid grid-cols-12 gap-2">
              <input
                className="input col-span-3"
                value={t.floor}
                onChange={(e) => change({ ...t, floor: e.target.value })}
                placeholder="14º"
              />
              <input
                className="input col-span-9"
                value={t.names}
                onChange={(e) => change({ ...t, names: e.target.value })}
                placeholder="McKinsey / Itaú"
              />
            </div>
          )}
          empty="Nenhum andar adicionado."
        />
      </Section>

      {/* Financeiro */}
      <Section title="Financeiro — Previsto x Realizado">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="Realizado (R$)">
            <input
              className="input"
              value={data.financial.realizedBRL}
              onChange={(e) =>
                update("financial", {
                  ...data.financial,
                  realizedBRL: e.target.value,
                })
              }
              placeholder="R$ 1,45M"
            />
          </Field>
          <Field label="Desvio vs Previsto">
            <input
              className="input"
              value={data.financial.deviationPct}
              onChange={(e) =>
                update("financial", {
                  ...data.financial,
                  deviationPct: e.target.value,
                })
              }
              placeholder="-3,44%"
            />
          </Field>
          <Field label="Economia Acumulada">
            <input
              className="input"
              value={data.financial.accumulatedSavingsBRL}
              onChange={(e) =>
                update("financial", {
                  ...data.financial,
                  accumulatedSavingsBRL: e.target.value,
                })
              }
              placeholder="R$ 66K"
            />
          </Field>
          <Field label="Inadimplência" className="md:col-span-3">
            <input
              className="input"
              value={data.financial.defaultsNote}
              onChange={(e) =>
                update("financial", {
                  ...data.financial,
                  defaultsNote: e.target.value,
                })
              }
              placeholder="Oncoclínicas — 4º e 10º andares"
            />
          </Field>
          <Field label="Observações" className="md:col-span-3">
            <textarea
              className="input min-h-[80px]"
              value={data.financial.observations}
              onChange={(e) =>
                update("financial", {
                  ...data.financial,
                  observations: e.target.value,
                })
              }
            />
          </Field>
        </div>
      </Section>

      {/* Investimentos */}
      <Section title="Investimentos & Melhorias">
        <Field label="Total investido (consolidado)">
          <input
            className="input"
            value={data.investments.totalInvestedBRL}
            onChange={(e) =>
              update("investments", {
                ...data.investments,
                totalInvestedBRL: e.target.value,
              })
            }
            placeholder="R$ 2,93M"
          />
        </Field>

        <SubGroup
          title="Concluídos"
          onAdd={() =>
            update("investments", {
              ...data.investments,
              completed: [
                ...data.investments.completed,
                { name: "", value: "" },
              ],
            })
          }
        >
          <ListEditor
            items={data.investments.completed}
            onChange={(items) =>
              update("investments", { ...data.investments, completed: items })
            }
            render={(it, _i, change) => (
              <InvestmentRow it={it} onChange={change} />
            )}
            empty="Nenhum item concluído."
          />
        </SubGroup>

        <SubGroup
          title="Em andamento"
          onAdd={() =>
            update("investments", {
              ...data.investments,
              inProgress: [
                ...data.investments.inProgress,
                { name: "", value: "" },
              ],
            })
          }
        >
          <ListEditor
            items={data.investments.inProgress}
            onChange={(items) =>
              update("investments", {
                ...data.investments,
                inProgress: items,
              })
            }
            render={(it, _i, change) => (
              <InvestmentRow it={it} onChange={change} />
            )}
            empty="Nenhum item em andamento."
          />
        </SubGroup>
      </Section>

      {/* Consumos */}
      <Section title="Consumos — Água & Energia">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Field label="Água — Período Anterior (m³)">
            <input
              type="number"
              className="input"
              value={data.consumption.water.previous}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  water: {
                    ...data.consumption.water,
                    previous: Number(e.target.value),
                  },
                })
              }
            />
          </Field>
          <Field label="Água — Período Atual (m³)">
            <input
              type="number"
              className="input"
              value={data.consumption.water.current}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  water: {
                    ...data.consumption.water,
                    current: Number(e.target.value),
                  },
                })
              }
            />
          </Field>
          <Field label="Água — Variação (%)">
            <input
              type="number"
              step="0.1"
              className="input"
              value={data.consumption.water.changePct}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  water: {
                    ...data.consumption.water,
                    changePct: Number(e.target.value),
                  },
                })
              }
            />
          </Field>
          <Field label="Água — Economia estimada (R$)">
            <input
              className="input"
              value={data.consumption.water.savings ?? ""}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  water: {
                    ...data.consumption.water,
                    savings: e.target.value,
                  },
                })
              }
            />
          </Field>
          <Field label="Água — Observação" className="md:col-span-2">
            <input
              className="input"
              value={data.consumption.water.note ?? ""}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  water: {
                    ...data.consumption.water,
                    note: e.target.value,
                  },
                })
              }
            />
          </Field>

          <Field label="Energia — Período Anterior (kWh)">
            <input
              type="number"
              className="input"
              value={data.consumption.energy.previous}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  energy: {
                    ...data.consumption.energy,
                    previous: Number(e.target.value),
                  },
                })
              }
            />
          </Field>
          <Field label="Energia — Período Atual (kWh)">
            <input
              type="number"
              className="input"
              value={data.consumption.energy.current}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  energy: {
                    ...data.consumption.energy,
                    current: Number(e.target.value),
                  },
                })
              }
            />
          </Field>
          <Field label="Energia — Variação (%)">
            <input
              type="number"
              step="0.1"
              className="input"
              value={data.consumption.energy.changePct}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  energy: {
                    ...data.consumption.energy,
                    changePct: Number(e.target.value),
                  },
                })
              }
            />
          </Field>
          <Field label="Energia — Custo Anterior">
            <input
              className="input"
              value={data.consumption.energy.costPrevious ?? ""}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  energy: {
                    ...data.consumption.energy,
                    costPrevious: e.target.value,
                  },
                })
              }
            />
          </Field>
          <Field label="Energia — Custo Atual">
            <input
              className="input"
              value={data.consumption.energy.costCurrent ?? ""}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  energy: {
                    ...data.consumption.energy,
                    costCurrent: e.target.value,
                  },
                })
              }
            />
          </Field>
          <Field label="Energia — Observação" className="md:col-span-2">
            <input
              className="input"
              value={data.consumption.energy.note ?? ""}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  energy: {
                    ...data.consumption.energy,
                    note: e.target.value,
                  },
                })
              }
            />
          </Field>
          <Field label="Fonte / observações" className="md:col-span-2">
            <input
              className="input"
              value={data.consumption.source}
              onChange={(e) =>
                update("consumption", {
                  ...data.consumption,
                  source: e.target.value,
                })
              }
            />
          </Field>
        </div>
      </Section>

      {/* Manutenções */}
      <Section title="Manutenções">
        <SubGroup
          title="Serviços executados no mês"
          onAdd={() =>
            update("maintenance", {
              ...data.maintenance,
              executed: [...data.maintenance.executed, ""],
            })
          }
        >
          <ListEditor
            items={data.maintenance.executed}
            onChange={(items) =>
              update("maintenance", { ...data.maintenance, executed: items })
            }
            render={(it, _i, change) => (
              <input
                className="input"
                value={it}
                onChange={(e) => change(e.target.value)}
                placeholder="Descrição do serviço"
              />
            )}
            empty="Nenhum serviço informado."
          />
        </SubGroup>

        <SubGroup
          title="Programação"
          onAdd={() =>
            update("maintenance", {
              ...data.maintenance,
              scheduled2026: [
                ...data.maintenance.scheduled2026,
                { when: "", task: "" },
              ],
            })
          }
        >
          <ListEditor
            items={data.maintenance.scheduled2026}
            onChange={(items) =>
              update("maintenance", {
                ...data.maintenance,
                scheduled2026: items,
              })
            }
            render={(it, _i, change) => (
              <ScheduledRow it={it} onChange={change} />
            )}
            empty="Nenhuma manutenção programada."
          />
        </SubGroup>
      </Section>

      {/* Recomendações */}
      <Section
        title="Recomendações estratégicas"
        action={
          <AddButton
            onClick={() =>
              update("recommendations", [
                ...data.recommendations,
                {
                  icon: "star",
                  title: "",
                  description: "",
                  priority: "media",
                },
              ])
            }
            label="+ Recomendação"
          />
        }
      >
        <ListEditor
          items={data.recommendations}
          onChange={(items) => update("recommendations", items)}
          render={(it, _i, change) => (
            <RecommendationRow it={it} onChange={change} />
          )}
          empty="Nenhuma recomendação."
        />
      </Section>

      <div className="flex justify-end gap-2 pt-2">
        <Link
          href={cancelHref}
          className="px-4 py-2 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50"
        >
          Cancelar
        </Link>
        <button
          type="submit"
          disabled={submitting}
          className="px-4 py-2 bg-brand-500 text-white rounded-xl font-semibold text-sm hover:bg-brand-600 transition-all disabled:opacity-50"
        >
          {submitting
            ? "Salvando..."
            : isEdit
            ? "Salvar alterações"
            : "Criar relatório"}
        </button>
      </div>

      <style jsx global>{`
        .input {
          width: 100%;
          padding: 0.5rem 0.75rem;
          border: 1px solid #e5e7eb;
          border-radius: 0.625rem;
          font-size: 0.875rem;
          background: white;
          transition: all 0.15s;
        }
        .input:focus {
          outline: none;
          border-color: #16375e;
          box-shadow: 0 0 0 3px rgba(22, 55, 94, 0.18);
        }
        .input:disabled {
          background: #f8fafc;
          color: #6b7280;
        }
      `}</style>
    </form>
  );
}

function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-gray-900">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function SubGroup({
  title,
  children,
  onAdd,
}: {
  title: string;
  children: React.ReactNode;
  onAdd: () => void;
}) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
          {title}
        </p>
        <AddButton onClick={onAdd} label="+ Adicionar" />
      </div>
      {children}
    </div>
  );
}

function AddButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-xs font-semibold text-brand-700 hover:text-brand-800 bg-brand-50 border border-brand-100 px-2.5 py-1 rounded-md"
    >
      {label}
    </button>
  );
}

function Field({
  label,
  required,
  children,
  className,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className || ""}`}>
      <span className="text-xs font-semibold text-gray-700 mb-1.5 block">
        {label}
        {required && <span className="text-red-500 ml-1">*</span>}
      </span>
      {children}
    </label>
  );
}

function NumField({
  label,
  value,
  onChange,
  hint,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  hint?: string;
}) {
  return (
    <Field label={label}>
      <input
        type="number"
        step="0.1"
        className="input"
        value={Number.isNaN(value) ? 0 : value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {hint && <span className="text-[10px] text-gray-400 mt-1">{hint}</span>}
    </Field>
  );
}

interface ListEditorProps<T> {
  items: T[];
  onChange: (items: T[]) => void;
  render: (item: T, index: number, change: (next: T) => void) => React.ReactNode;
  empty: string;
}

function ListEditor<T>({ items, onChange, render, empty }: ListEditorProps<T>) {
  if (items.length === 0)
    return <p className="text-xs text-gray-400 italic">{empty}</p>;
  return (
    <ul className="space-y-2">
      {items.map((it, i) => (
        <li key={i} className="flex items-start gap-2">
          <div className="flex-1 min-w-0">
            {render(it, i, (next) => {
              const copy = [...items];
              copy[i] = next;
              onChange(copy);
            })}
          </div>
          <button
            type="button"
            onClick={() => onChange(items.filter((_, j) => j !== i))}
            className="text-xs text-red-500 hover:text-red-700 px-2 py-2"
            title="Remover"
          >
            ✕
          </button>
        </li>
      ))}
    </ul>
  );
}

function InvestmentRow({
  it,
  onChange,
}: {
  it: InvestmentItem;
  onChange: (next: InvestmentItem) => void;
}) {
  return (
    <div className="grid grid-cols-12 gap-2">
      <input
        className="input col-span-8"
        value={it.name}
        onChange={(e) => onChange({ ...it, name: e.target.value })}
        placeholder="Nome do item"
      />
      <input
        className="input col-span-4"
        value={it.value}
        onChange={(e) => onChange({ ...it, value: e.target.value })}
        placeholder="R$ 100K"
      />
    </div>
  );
}

function ScheduledRow({
  it,
  onChange,
}: {
  it: ScheduledMaintenance;
  onChange: (next: ScheduledMaintenance) => void;
}) {
  return (
    <div className="grid grid-cols-12 gap-2">
      <input
        className="input col-span-3"
        value={it.when}
        onChange={(e) => onChange({ ...it, when: e.target.value })}
        placeholder="Mai/2026"
      />
      <input
        className="input col-span-9"
        value={it.task}
        onChange={(e) => onChange({ ...it, task: e.target.value })}
        placeholder="Manutenção..."
      />
    </div>
  );
}

function RecommendationRow({
  it,
  onChange,
}: {
  it: Recommendation;
  onChange: (next: Recommendation) => void;
}) {
  return (
    <div className="grid grid-cols-12 gap-2">
      <select
        className="input col-span-3"
        value={it.icon}
        onChange={(e) =>
          onChange({ ...it, icon: e.target.value as Recommendation["icon"] })
        }
      >
        <option value="star">★ Estratégica</option>
        <option value="warning">! Alerta</option>
        <option value="check">✓ Aprovação</option>
        <option value="leaf">🌿 Sustentabilidade</option>
        <option value="water">💧 Água</option>
        <option value="energy">⚡ Energia</option>
      </select>
      <select
        className="input col-span-3"
        value={it.priority}
        onChange={(e) =>
          onChange({
            ...it,
            priority: e.target.value as Recommendation["priority"],
          })
        }
      >
        <option value="alta">Alta prioridade</option>
        <option value="media">Média prioridade</option>
        <option value="baixa">Informativa</option>
      </select>
      <input
        className="input col-span-6"
        value={it.title}
        onChange={(e) => onChange({ ...it, title: e.target.value })}
        placeholder="Título da recomendação"
      />
      <textarea
        className="input col-span-12 min-h-[60px]"
        value={it.description}
        onChange={(e) => onChange({ ...it, description: e.target.value })}
        placeholder="Descrição da recomendação..."
      />
    </div>
  );
}
