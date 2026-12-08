import { EFFORT_TOPIC_BY_KEY, EffortTopicConfig, EffortTopicKey } from "./effort";
import { toISODateLocal } from "./formatDate";

export type DemandStatus =
  | "DONE"
  | "OVERDUE"
  | "DUE_SOON"
  | "ON_TRACK"
  | "NO_DEADLINE";

export interface DemandLike {
  id?: string;
  groupName: string;
  category: string;
  description?: string | null;
  dueDate?: string | Date | null;
  completedAt?: string | Date | null;
  completionNote?: string | null;
  completedBy?: { name: string } | null;
}

export const DUE_SOON_DAYS = 7;

export const STATUS_CONFIG: Record<
  DemandStatus,
  { label: string; color: string; bgClass: string; textClass: string; ringClass: string }
> = {
  DONE: {
    label: "Concluída",
    color: "#14b8a6",
    bgClass: "bg-teal-50",
    textClass: "text-teal-700",
    ringClass: "ring-teal-500/20",
  },
  OVERDUE: {
    label: "Atrasada",
    color: "#ef4444",
    bgClass: "bg-red-50",
    textClass: "text-red-700",
    ringClass: "ring-red-500/20",
  },
  DUE_SOON: {
    label: "Vencendo",
    color: "#f59e0b",
    bgClass: "bg-amber-50",
    textClass: "text-amber-700",
    ringClass: "ring-amber-500/20",
  },
  ON_TRACK: {
    label: "Em prazo",
    color: "#3b82f6",
    bgClass: "bg-blue-50",
    textClass: "text-blue-700",
    ringClass: "ring-blue-500/20",
  },
  NO_DEADLINE: {
    label: "Sem prazo",
    color: "#6b7280",
    bgClass: "bg-gray-50",
    textClass: "text-gray-600",
    ringClass: "ring-gray-300/20",
  },
};

export function getDemandStatus(
  item: { dueDate?: string | Date | null; completedAt?: string | Date | null },
  reference: Date = new Date()
): DemandStatus {
  if (item.completedAt) return "DONE";
  if (!item.dueDate) return "NO_DEADLINE";
  const due = new Date(item.dueDate).getTime();
  const now = reference.getTime();
  if (due < startOfDay(reference).getTime()) return "OVERDUE";
  const limit = now + DUE_SOON_DAYS * 24 * 60 * 60 * 1000;
  if (due <= limit) return "DUE_SOON";
  return "ON_TRACK";
}

export function isPending(item: { completedAt?: string | Date | null }): boolean {
  return !item.completedAt;
}

export function hasDeadline(item: { dueDate?: string | Date | null }): boolean {
  return !!item.dueDate;
}

export function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function daysUntil(due: string | Date, reference: Date = new Date()): number {
  const ms = new Date(due).getTime() - startOfDay(reference).getTime();
  return Math.ceil(ms / (24 * 60 * 60 * 1000));
}

export function formatRelativeDue(
  due: string | Date | null | undefined,
  reference: Date = new Date()
): string {
  if (!due) return "—";
  const days = daysUntil(due, reference);
  if (days === 0) return "vence hoje";
  if (days === 1) return "vence amanhã";
  if (days === -1) return "venceu ontem";
  if (days > 1) return `em ${days} dias`;
  return `${Math.abs(days)} dias atrasada`;
}

export function topicForDemand(groupName: string): EffortTopicConfig | null {
  if (groupName in EFFORT_TOPIC_BY_KEY) {
    return EFFORT_TOPIC_BY_KEY[groupName as EffortTopicKey];
  }
  return null;
}

export interface DemandSummary {
  total: number;
  overdue: number;
  dueSoon: number;
  onTrack: number;
}

/** Mesma conta do Relatório de pendências (legenda / KPIs). */
export function sharePercent(value: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((value / total) * 100);
}

/** Colunas do board / resumo da propriedade — mesma fonte da verdade. */
export type BoardColumnId = "todo" | "doing" | "done";

/** Concluídas ficam no board só por este período; depois só no relatório. */
export const DONE_BOARD_DAYS = 30;

export const BOARD_COLUMNS: {
  id: BoardColumnId;
  label: string;
  hint: string;
  color: string;
}[] = [
  {
    id: "todo",
    label: "Vencidos",
    hint: "Prazo vencido",
    color: STATUS_CONFIG.OVERDUE.color,
  },
  {
    id: "doing",
    label: "Em andamento",
    hint: "No prazo · vencendo em 7 dias",
    color: STATUS_CONFIG.ON_TRACK.color,
  },
  {
    id: "done",
    label: "Concluídos",
    hint: "Últimos 30 dias",
    color: STATUS_CONFIG.DONE.color,
  },
];

/**
 * Sugere um prazo (YYYY-MM-DD) coerente com a coluna-alvo do board.
 * Alinhado a `getDemandStatus` / colunas do DemandBoard:
 * - `todo` (Vencidos) → ontem → OVERDUE
 * - `doing` (Em andamento) → hoje + 14 dias → ON_TRACK (além de DUE_SOON_DAYS)
 * - `done` (Concluídos) → null — usa conclusão (`completedAt`), não prazo
 */
export function suggestDeadlineForColumn(
  columnId: BoardColumnId,
  now: Date = new Date()
): string | null {
  const base = startOfDay(now);
  if (columnId === "todo") {
    base.setDate(base.getDate() - 1);
    return toISODateLocal(base);
  }
  if (columnId === "doing") {
    // Firmemente em ON_TRACK (DUE_SOON_DAYS + 7 = 14).
    base.setDate(base.getDate() + DUE_SOON_DAYS + 7);
    return toISODateLocal(base);
  }
  return null;
}

/** Texto de apoio ao ajustar prazo após arrastar para outra coluna. */
export function boardMoveDeadlineHint(columnId: BoardColumnId): string {
  if (columnId === "todo") {
    return "Para ficar em Vencidos, o prazo precisa ser uma data já passada. Ajuste se quiser.";
  }
  if (columnId === "doing") {
    return "Para ficar Em andamento, use uma data futura (no prazo ou vencendo em até 7 dias).";
  }
  return "Para Concluídos, confirme a conclusão desta demanda — a coluna segue a data de conclusão, não o prazo.";
}

/** Coluna do board em que o item aparece hoje (ou null se fora do board). */
export function getBoardColumn(
  item: { dueDate?: string | Date | null; completedAt?: string | Date | null },
  reference: Date = new Date()
): BoardColumnId | null {
  const status = getDemandStatus(item, reference);
  if (status === "DONE") {
    return isCompletedWithinDays(item.completedAt, DONE_BOARD_DAYS, reference)
      ? "done"
      : null;
  }
  if (status === "OVERDUE") return "todo";
  if (status === "DUE_SOON" || status === "ON_TRACK") return "doing";
  return null;
}

export interface BoardSummary {
  /** Total no board (vencidos + andamento + concluídos 30d). */
  total: number;
  overdue: number;
  /** Em andamento = dueSoon + onTrack (mesma coluna do board). */
  doing: number;
  /** Subconjunto de doing: vence em até DUE_SOON_DAYS. */
  dueSoon: number;
  /** Subconjunto de doing: prazo além de DUE_SOON_DAYS. */
  onTrack: number;
  done: number;
}

export function isCompletedWithinDays(
  completedAt: string | Date | null | undefined,
  days: number,
  reference: Date = new Date()
): boolean {
  if (!completedAt) return false;
  const completed = new Date(completedAt).getTime();
  if (Number.isNaN(completed)) return false;
  const cutoff = startOfDay(reference).getTime() - days * 24 * 60 * 60 * 1000;
  return completed >= cutoff;
}

/** Contagens alinhadas às colunas do DemandBoard. */
export function summarizeBoard<T extends DemandLike>(
  items: T[],
  reference: Date = new Date()
): BoardSummary {
  let overdue = 0;
  let dueSoon = 0;
  let onTrack = 0;
  let done = 0;
  for (const item of items) {
    const status = getDemandStatus(item, reference);
    if (status === "DONE") {
      if (isCompletedWithinDays(item.completedAt, DONE_BOARD_DAYS, reference)) {
        done++;
      }
    } else if (status === "OVERDUE") {
      overdue++;
    } else if (status === "DUE_SOON") {
      dueSoon++;
    } else if (status === "ON_TRACK") {
      onTrack++;
    }
  }
  const doing = dueSoon + onTrack;
  return {
    total: overdue + doing + done,
    overdue,
    doing,
    dueSoon,
    onTrack,
    done,
  };
}

export function summarizePending<T extends DemandLike>(
  items: T[],
  reference: Date = new Date()
): DemandSummary {
  let overdue = 0;
  let dueSoon = 0;
  let onTrack = 0;
  for (const item of items) {
    if (item.completedAt) continue;
    if (!item.dueDate) continue;
    const status = getDemandStatus(item, reference);
    if (status === "OVERDUE") overdue++;
    else if (status === "DUE_SOON") dueSoon++;
    else if (status === "ON_TRACK") onTrack++;
  }
  return { total: overdue + dueSoon + onTrack, overdue, dueSoon, onTrack };
}

export function sortByUrgency<T extends DemandLike>(
  items: T[],
  reference: Date = new Date()
): T[] {
  const order: Record<DemandStatus, number> = {
    OVERDUE: 0,
    DUE_SOON: 1,
    ON_TRACK: 2,
    NO_DEADLINE: 3,
    DONE: 4,
  };
  return [...items].sort((a, b) => {
    const sa = getDemandStatus(a, reference);
    const sb = getDemandStatus(b, reference);
    if (order[sa] !== order[sb]) return order[sa] - order[sb];
    const da = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    const db = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
    return da - db;
  });
}
