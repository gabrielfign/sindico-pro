export type EffortTopicKey =
  | "Operação"
  | "Infraestrutura"
  | "Administrativo"
  | "Gestão"
  | "Reunião";

export interface EffortTopicConfig {
  key: EffortTopicKey;
  label: string;
  color: string;
  bgClass: string;
  textClass: string;
  ringClass: string;
  iconPath: string;
  description: string;
}

// Visual config per topic. Icons are inline SVG paths (24x24).
export const EFFORT_TOPICS: EffortTopicConfig[] = [
  {
    key: "Operação",
    label: "Operação",
    color: "#3b82f6",
    bgClass: "bg-blue-500",
    textClass: "text-blue-700",
    ringClass: "ring-blue-500/20",
    iconPath:
      "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065zM15 12a3 3 0 11-6 0 3 3 0 016 0z",
    description: "Manutenção, limpeza, segurança e portaria",
  },
  {
    key: "Infraestrutura",
    label: "Infraestrutura",
    color: "#f97316",
    bgClass: "bg-orange-500",
    textClass: "text-orange-700",
    ringClass: "ring-orange-500/20",
    iconPath:
      "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4",
    description: "Elétrica, hidráulica, elevadores e obras",
  },
  {
    key: "Administrativo",
    label: "Administrativo",
    color: "#8b5cf6",
    bgClass: "bg-violet-500",
    textClass: "text-violet-700",
    ringClass: "ring-violet-500/20",
    iconPath:
      "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    description: "Contratos, financeiro e fornecedores",
  },
  {
    key: "Gestão",
    label: "Gestão",
    color: "#14b8a6",
    bgClass: "bg-teal-500",
    textClass: "text-teal-700",
    ringClass: "ring-teal-500/20",
    iconPath:
      "M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z",
    description: "Conselho, assembleias e comunicação",
  },
  {
    key: "Reunião",
    label: "Reunião",
    color: "#16375E",
    bgClass: "bg-brand-500",
    textClass: "text-brand-700",
    ringClass: "ring-brand-500/20",
    iconPath:
      "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z",
    description: "Assembleias, conselho e reuniões com fornecedores",
  },
];

export const EFFORT_TOPIC_BY_KEY: Record<EffortTopicKey, EffortTopicConfig> =
  EFFORT_TOPICS.reduce(
    (acc, t) => ({ ...acc, [t.key]: t }),
    {} as Record<EffortTopicKey, EffortTopicConfig>
  );

export interface AgendaItemLike {
  groupName: string;
  category?: string;
  description?: string | null;
}

export interface ActivityLogLike {
  agendaType?: string;
  meetingType?: string;
  agendaItems?: AgendaItemLike[];
  date?: string | Date;
}

export interface EffortSlice {
  topic: EffortTopicConfig;
  weight: number;
  percent: number; // 0..100
  count: number; // raw item count contributing
}

export interface EffortBreakdown {
  total: number;
  slices: EffortSlice[]; // always in EFFORT_TOPICS order
  dominant: EffortSlice | null;
  totalItems: number; // raw count of agenda items (inclui ações de reunião)
  reportCount: number; // 1 for single, N for aggregates
}

const EMPTY_WEIGHTS = (): Record<EffortTopicKey, { weight: number; count: number }> => ({
  "Operação": { weight: 0, count: 0 },
  "Infraestrutura": { weight: 0, count: 0 },
  "Administrativo": { weight: 0, count: 0 },
  "Gestão": { weight: 0, count: 0 },
  "Reunião": { weight: 0, count: 0 },
});

const isTopicKey = (s: string): s is EffortTopicKey =>
  s === "Operação" ||
  s === "Infraestrutura" ||
  s === "Administrativo" ||
  s === "Gestão" ||
  s === "Reunião";

/**
 * Compute the effort breakdown for a single activity log.
 *
 * Rules (F11 — agenda unificada):
 * - Reunião (agendaType "reuniao" ou item Gestão→Reunião): peso no tópico
 *   "Reunião" = max(1, ações com groupName "Reunião").
 * - Demais itens de agenda (Operação, Infra, etc.): 1 pt + bônus por descrição
 *   substancial (>= 10 chars), como em acompanhamento.
 * - Relatórios legados só com agendaType "acompanhamento" continuam iguais.
 * - Relatórios legados só com agendaType "reuniao" sem outros itens: só tópico Reunião.
 */
export function computeEffort(log: ActivityLogLike): EffortBreakdown {
  const weights = EMPTY_WEIGHTS();
  const items = log.agendaItems ?? [];
  const agendaType = (log.agendaType || "").toLowerCase();

  const meetingItems = items.filter((it) => it.groupName === "Reunião");
  const checklistItems = items.filter((it) => it.groupName !== "Reunião");

  const isMeetingReport =
    agendaType === "reuniao" || meetingItems.length > 0;

  if (isMeetingReport) {
    const w = Math.max(1, meetingItems.length);
    weights["Reunião"].weight += w;
    weights["Reunião"].count += Math.max(1, meetingItems.length);
  }

  const itemsToScore =
    checklistItems.length > 0
      ? checklistItems
      : agendaType === "acompanhamento"
        ? items
        : [];

  for (const item of itemsToScore) {
    const group = item.groupName;
    if (!isTopicKey(group)) continue;
    const desc = (item.description || "").trim();
    let pts = 1;
    if (desc.length >= 10) {
      pts += Math.min(1, desc.length / 200);
    }
    weights[group].weight += pts;
    weights[group].count += 1;
  }

  return finalize(weights, 1);
}

/**
 * Aggregate effort across multiple reports.
 */
export function aggregateEffort(logs: ActivityLogLike[]): EffortBreakdown {
  const weights = EMPTY_WEIGHTS();
  for (const log of logs) {
    const single = computeEffort(log);
    for (const slice of single.slices) {
      weights[slice.topic.key].weight += slice.weight;
      weights[slice.topic.key].count += slice.count;
    }
  }
  return finalize(weights, logs.length);
}

function finalize(
  weights: Record<EffortTopicKey, { weight: number; count: number }>,
  reportCount: number
): EffortBreakdown {
  const total = (Object.values(weights) as { weight: number; count: number }[]).reduce(
    (acc, w) => acc + w.weight,
    0
  );
  const totalItems = (Object.values(weights) as { weight: number; count: number }[]).reduce(
    (acc, w) => acc + w.count,
    0
  );

  const slices: EffortSlice[] = EFFORT_TOPICS.map((topic) => {
    const w = weights[topic.key];
    return {
      topic,
      weight: w.weight,
      count: w.count,
      percent: total > 0 ? (w.weight / total) * 100 : 0,
    };
  });

  const dominant =
    total > 0
      ? slices.reduce((max, s) => (s.weight > max.weight ? s : max), slices[0])
      : null;

  return { total, slices, dominant, totalItems, reportCount };
}

/**
 * Helpers for monthly grouping.
 */
export const MONTHS_PT_SHORT = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export const MONTHS_PT_LONG = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

export function logMonthKey(date: string | Date): string {
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function parseMonthKey(key: string): { year: number; month: number } | null {
  const m = /^(\d{4})-(\d{2})$/.exec(key);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]) };
}

export function formatMonthLabel(key: string): string {
  const parsed = parseMonthKey(key);
  if (!parsed) return key;
  return `${MONTHS_PT_LONG[parsed.month - 1]}/${parsed.year}`;
}
