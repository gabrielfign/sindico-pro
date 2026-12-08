import { randomBytes } from "crypto";
import type { BoardSummary } from "@/lib/demand";
import type { EffortTopicKey } from "@/lib/effort";
import {
  EFFORT_TOPIC_BY_KEY,
  EFFORT_TOPICS,
  type EffortBreakdown,
} from "@/lib/effort";
import type { ManagementReportData } from "@/lib/managementReport";
import type { DocValidityStatus } from "@/lib/propertyDocuments";
import type { SessionUser } from "@/lib/authClient";

export const REPORT_SHARE_TTL_DAYS = 5;
export const REPORT_SHARE_TOKEN_BYTES = 32;

export type ReportShareType =
  | "pending"
  | "effort"
  | "visit"
  | "documents"
  | "management";

export type ReportShareScope = "month" | "all";

export interface ReportShareFilters {
  scope?: ReportShareScope;
  monthKey?: string | null;
  kind?: "contract" | "document";
  activityId?: string;
  reportId?: string;
}

export interface SharedExporter {
  name: string;
  email?: string;
  jobTitle?: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
  role?: string;
}

export interface SharedDemandRow {
  id: string;
  groupName: string;
  category: string;
  description: string;
  dueDate: string | null;
  completedAt: string | null;
  completionNote: string | null;
  completedBy: { id?: string; name: string } | null;
  source?: {
    activityId: string;
    date: string;
    user?: { name: string };
    agendaType?: string;
    meetingType?: string;
  };
}

export interface PendingSharePayload {
  scope: ReportShareScope;
  monthKey: string | null;
  boardSummary: BoardSummary;
  demands: SharedDemandRow[];
}

export interface EffortShareSlice {
  topicKey: EffortTopicKey;
  weight: number;
  percent: number;
  count: number;
}

export interface EffortShareLog {
  id: string;
  date: string;
  summary: string;
  agendaType: string;
  meetingType: string;
  userName: string;
  agendaItems: Array<{
    id?: string;
    groupName: string;
    category?: string;
    description?: string;
    dueDate?: string | null;
    completedAt?: string | null;
  }>;
  media?: Array<{
    id?: string;
    url: string;
    type: string;
    name?: string;
  }>;
}

export interface EffortSharePayload {
  scope: ReportShareScope;
  monthKey: string | null;
  stats: {
    count: number;
    meetings: number;
    followUps: number;
    items: number;
  };
  effort: {
    total: number;
    totalItems: number;
    reportCount: number;
    slices: EffortShareSlice[];
    dominantTopicKey: EffortTopicKey | null;
  };
  logs: EffortShareLog[];
}

export interface VisitSharePayload {
  activityId?: string;
  visitDate: string;
  visitDateLabel: string;
  agendaType: string;
  agendaTypeLabel: string;
  meetingType?: string;
  title?: string;
  summary: string;
  items: Array<{
    category: string;
    description: string;
    dueDate: string | null;
  }>;
  photos: Array<{ url: string; name: string }>;
}

export interface DocumentsSharePayload {
  kind: "contract" | "document";
  counts: {
    total: number;
    valid: number;
    dueSoon: number;
    expired: number;
  };
  items: Array<{
    id: string;
    title: string;
    notes?: string;
    validUntil: string | null;
    status: DocValidityStatus;
    statusLabel: string;
    fileName?: string;
  }>;
}

export interface ManagementSharePayload {
  reportId: string;
  referenceMonth: number;
  referenceYear: number;
  data: ManagementReportData;
}

export type ReportSharePayload =
  | PendingSharePayload
  | EffortSharePayload
  | VisitSharePayload
  | DocumentsSharePayload
  | ManagementSharePayload;

export interface ReportShareSnapshot {
  version: 1;
  type: ReportShareType;
  createdAt: string;
  property: { id: string; name: string; address?: string };
  periodLabel: string;
  reportTitle: string;
  exporter?: SharedExporter | null;
  payload: ReportSharePayload;
}

const SHARE_LINK_HEADER = "Ver o relatório online:";
const SHARE_LINK_FOOTER = "Link válido por 5 dias.";

/** Remove bloco de link de compartilhamento do corpo do e-mail. */
export function stripShareLinkFromBody(body: string): string {
  const lines = body.replace(/\r\n/g, "\n").split("\n");
  const idx = lines.findIndex((l) => l.trim() === SHARE_LINK_HEADER);
  if (idx < 0) return body.trimEnd();

  let end = idx + 1;
  while (end < lines.length) {
    const t = lines[end].trim();
    if (t === SHARE_LINK_FOOTER) {
      end += 1;
      break;
    }
    if (t.startsWith("http://") || t.startsWith("https://") || t === "") {
      end += 1;
      continue;
    }
    break;
  }

  const before = lines.slice(0, idx);
  const after = lines.slice(end);
  while (before.length > 0 && before[before.length - 1].trim() === "") {
    before.pop();
  }
  const merged = [...before, ...after].join("\n").trimEnd();
  return merged;
}

/** Insere (ou substitui) o bloco com URL do relatório no corpo. */
export function appendShareLinkToBody(body: string, url: string): string {
  const base = stripShareLinkFromBody(body);
  const block = `\n\n${SHARE_LINK_HEADER}\n${url}\n\n${SHARE_LINK_FOOTER}`;
  return `${base}${block}`;
}

export function generateShareToken(): string {
  return randomBytes(REPORT_SHARE_TOKEN_BYTES).toString("base64url");
}

export function shareExpiresAt(from: Date = new Date()): Date {
  return new Date(
    from.getTime() + REPORT_SHARE_TTL_DAYS * 24 * 60 * 60 * 1000
  );
}

/** Base pública do app (HTTPS-friendly). */
export function getAppBaseUrl(requestOrigin?: string | null): string {
  const env = (process.env.NEXTAUTH_URL || process.env.APP_URL || "")
    .trim()
    .replace(/\/$/, "");
  if (env) return env;
  if (requestOrigin?.trim()) return requestOrigin.trim().replace(/\/$/, "");
  return "http://localhost:3000";
}

export function buildShareViewUrl(
  token: string,
  requestOrigin?: string | null
): string {
  return `${getAppBaseUrl(requestOrigin)}/r/${encodeURIComponent(token)}`;
}

export function isShareExpired(
  expiresAt: Date,
  revokedAt?: Date | null,
  now: Date = new Date()
): boolean {
  if (revokedAt) return true;
  return expiresAt.getTime() <= now.getTime();
}

export function exporterFromSession(
  user: SessionUser | null | undefined
): SharedExporter | null {
  if (!user) return null;
  return {
    name: user.name,
    email: user.email,
    jobTitle: user.jobTitle,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.currentOrgRole ?? undefined,
  };
}

/** Reconstrói EffortBreakdown a partir do payload serializado. */
export function hydrateEffortBreakdown(
  effort: EffortSharePayload["effort"]
): EffortBreakdown {
  const byKey = new Map(effort.slices.map((s) => [s.topicKey, s]));
  const slices = EFFORT_TOPICS.map((topic) => {
    const row = byKey.get(topic.key);
    return {
      topic,
      weight: row?.weight ?? 0,
      percent: row?.percent ?? 0,
      count: row?.count ?? 0,
    };
  });
  const dominant =
    effort.dominantTopicKey && EFFORT_TOPIC_BY_KEY[effort.dominantTopicKey]
      ? slices.find((s) => s.topic.key === effort.dominantTopicKey) || null
      : slices.find((s) => s.weight > 0) || null;

  return {
    total: effort.total,
    totalItems: effort.totalItems,
    reportCount: effort.reportCount,
    slices,
    dominant: dominant && dominant.weight > 0 ? dominant : null,
  };
}

export function serializeEffortBreakdown(
  breakdown: EffortBreakdown
): EffortSharePayload["effort"] {
  return {
    total: breakdown.total,
    totalItems: breakdown.totalItems,
    reportCount: breakdown.reportCount,
    slices: breakdown.slices.map((s) => ({
      topicKey: s.topic.key,
      weight: s.weight,
      percent: s.percent,
      count: s.count,
    })),
    dominantTopicKey: breakdown.dominant?.topic.key ?? null,
  };
}

export function parseSnapshot(raw: string): ReportShareSnapshot | null {
  try {
    const data = JSON.parse(raw) as ReportShareSnapshot;
    if (!data || data.version !== 1 || !data.type || !data.payload) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

export const REPORT_SHARE_TYPES: ReportShareType[] = [
  "pending",
  "effort",
  "visit",
  "documents",
  "management",
];

export function isReportShareType(v: unknown): v is ReportShareType {
  return (
    typeof v === "string" &&
    (REPORT_SHARE_TYPES as string[]).includes(v)
  );
}
