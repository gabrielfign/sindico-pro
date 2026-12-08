/**
 * Rascunhos de novo relatório — persistidos no navegador por usuário.
 * Suporta N rascunhos abertos (índice + payload por draftId).
 * Não se aplica à edição de relatório já salvo.
 */

import {
  REUNIAO_CHECKLIST_KEY,
  displayMeetingType,
} from "@/lib/agendaTaxonomy";

export const REPORT_DRAFT_VERSION = 1 as const;

export interface ReportDraftMedia {
  url: string;
  type: string;
  name: string;
}

export interface ReportDraft {
  version: typeof REPORT_DRAFT_VERSION;
  updatedAt: number;
  title: string;
  summary: string;
  visitDate: string;
  agendaType: "" | "acompanhamento" | "reuniao";
  meetingType: string;
  selectedItems: Record<string, boolean>;
  itemDescriptions: Record<string, string>;
  itemDueDates: Record<string, string>;
  expandedGroups: Record<string, boolean>;
  meetingActions: {
    category: string;
    description: string;
    dueDate: string | null;
  }[];
  mediaFiles: ReportDraftMedia[];
  /** Texto do assistente de IA (antes do “Preencher formulário”). */
  assistantText: string;
}

export interface DraftIndexEntry {
  draftId: string;
  propertyId: string;
  propertyName: string;
  title?: string;
  updatedAt: number;
  agendaHint?: string;
  /** Data do documento (visita/reunião), YYYY-MM-DD. */
  visitDate?: string;
}

export interface StoredReportDraft extends ReportDraft {
  propertyId: string;
  propertyName: string;
}

function indexKey(userId: string): string {
  return `sp:reportDrafts:u${userId}`;
}

function payloadKey(userId: string, draftId: string): string {
  return `sp:reportDraft:u${userId}:d${draftId}`;
}

function readUserId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    // Sessão Sindico Pro: localStorage "sp_user" (ver src/lib/authClient.ts).
    const raw = localStorage.getItem("sp_user");
    if (!raw) return null;
    const u = JSON.parse(raw) as { id?: string };
    return u?.id != null ? String(u.id) : null;
  } catch {
    return null;
  }
}

export function createDraftId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function emptyReportDraft(visitDate: string): ReportDraft {
  return {
    version: REPORT_DRAFT_VERSION,
    updatedAt: Date.now(),
    title: "",
    summary: "",
    visitDate,
    agendaType: "",
    meetingType: "",
    selectedItems: {},
    itemDescriptions: {},
    itemDueDates: {},
    expandedGroups: {},
    meetingActions: [],
    mediaFiles: [],
    assistantText: "",
  };
}

export function reportDraftHasContent(
  draft: Partial<ReportDraft> | null | undefined
): boolean {
  if (!draft) return false;
  if (draft.title?.trim()) return true;
  if (draft.summary?.trim()) return true;
  if (draft.agendaType) return true;
  if (draft.meetingType?.trim()) return true;
  if (draft.assistantText?.trim()) return true;
  if ((draft.mediaFiles?.length ?? 0) > 0) return true;
  if (
    draft.meetingActions?.some((a) => a.category.trim() || a.description.trim())
  ) {
    return true;
  }
  if (Object.values(draft.selectedItems ?? {}).some(Boolean)) return true;
  if (Object.values(draft.itemDescriptions ?? {}).some((d) => d.trim())) {
    return true;
  }
  if (Object.keys(draft.itemDueDates ?? {}).length > 0) return true;
  return false;
}

export function agendaHintFromDraft(draft: ReportDraft): string | undefined {
  const hasReuniao =
    draft.selectedItems?.[REUNIAO_CHECKLIST_KEY] ||
    draft.agendaType === "reuniao";
  if (hasReuniao) {
    return draft.meetingType
      ? `Reunião · ${displayMeetingType(draft.meetingType)}`
      : "Reunião";
  }
  if (
    draft.agendaType === "acompanhamento" ||
    Object.values(draft.selectedItems ?? {}).some(Boolean)
  ) {
    return "Visita";
  }
  return undefined;
}

function readIndex(userId: string): DraftIndexEntry[] {
  try {
    const raw = localStorage.getItem(indexKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DraftIndexEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIndex(userId: string, entries: DraftIndexEntry[]): void {
  try {
    localStorage.setItem(indexKey(userId), JSON.stringify(entries));
  } catch {
    /* quota / private mode */
  }
}

function sortIndex(entries: DraftIndexEntry[]): DraftIndexEntry[] {
  return [...entries].sort((a, b) => b.updatedAt - a.updatedAt);
}

function upsertIndexEntry(
  userId: string,
  entry: DraftIndexEntry
): void {
  const entries = readIndex(userId).filter((e) => e.draftId !== entry.draftId);
  entries.push(entry);
  writeIndex(userId, sortIndex(entries));
}

function removeIndexEntry(userId: string, draftId: string): void {
  writeIndex(
    userId,
    readIndex(userId).filter((e) => e.draftId !== draftId)
  );
}

function buildIndexEntry(
  draftId: string,
  propertyId: string,
  propertyName: string,
  draft: ReportDraft
): DraftIndexEntry {
  return {
    draftId,
    propertyId,
    propertyName: propertyName || `Empreendimento ${propertyId}`,
    title: draft.title.trim() || undefined,
    updatedAt: draft.updatedAt,
    agendaHint: agendaHintFromDraft(draft),
    visitDate: draft.visitDate || undefined,
  };
}

export function listDrafts(): DraftIndexEntry[] {
  if (typeof window === "undefined") return [];
  const userId = readUserId();
  if (!userId) return [];
  return sortIndex(readIndex(userId)).map((entry) => {
    if (entry.visitDate) return entry;
    const payload = loadDraftById(entry.draftId);
    if (!payload?.visitDate) return entry;
    return { ...entry, visitDate: payload.visitDate };
  });
}

export function listDraftsForProperty(
  propertyId: string | number
): DraftIndexEntry[] {
  const pid = String(propertyId);
  return listDrafts().filter((d) => d.propertyId === pid);
}

export function loadDraftById(draftId: string): StoredReportDraft | null {
  if (typeof window === "undefined") return null;
  const userId = readUserId();
  if (!userId) return null;
  try {
    const raw = localStorage.getItem(payloadKey(userId, draftId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredReportDraft;
    if (!parsed || parsed.version !== REPORT_DRAFT_VERSION) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDraftById(
  draftId: string,
  propertyId: string | number,
  propertyName: string,
  draft: Omit<ReportDraft, "version" | "updatedAt"> & {
    version?: number;
    updatedAt?: number;
  }
): void {
  if (typeof window === "undefined") return;
  const userId = readUserId();
  if (!userId) return;

  const payload: StoredReportDraft = {
    ...draft,
    version: REPORT_DRAFT_VERSION,
    updatedAt: Date.now(),
    propertyId: String(propertyId),
    propertyName,
    mediaFiles: (draft.mediaFiles || []).map((m) => ({
      url: m.url,
      type: m.type,
      name: m.name,
    })),
  };

  if (!reportDraftHasContent(payload)) {
    clearDraftById(draftId);
    return;
  }

  try {
    localStorage.setItem(
      payloadKey(userId, draftId),
      JSON.stringify(payload)
    );
    upsertIndexEntry(
      userId,
      buildIndexEntry(draftId, String(propertyId), propertyName, payload)
    );
  } catch {
    /* quota / private mode */
  }
}

export function clearDraftById(draftId: string): void {
  if (typeof window === "undefined") return;
  const userId = readUserId();
  if (!userId) return;
  try {
    localStorage.removeItem(payloadKey(userId, draftId));
    removeIndexEntry(userId, draftId);
  } catch {
    /* ignore */
  }
}

export function formatDraftSavedAt(ts: number): string {
  try {
    return new Intl.DateTimeFormat("pt-BR", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(ts));
  } catch {
    return "";
  }
}
