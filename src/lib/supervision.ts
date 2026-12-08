import { formatExportDateYmd } from "@/lib/exportFileName";
import { formatDateBR, formatDateTimeBR, parseDateOnly } from "@/lib/formatDate";
import {
  DEFAULT_METER_VARIATION_PCT,
  DEFAULT_POOL_RANGES,
  parseTemplate,
  type SupervisionTemplate,
  type TemplateBlock,
  type TemplateItem,
} from "@/lib/supervisionTemplate";

export const SUPERVISION_TTL_MS = 24 * 60 * 60 * 1000;

export const SUPERVISION_SHIFTS = ["DIURNO", "NOTURNO"] as const;
export type SupervisionShift = (typeof SUPERVISION_SHIFTS)[number];

export const SUPERVISION_SHIFT_LABELS: Record<SupervisionShift, string> = {
  DIURNO: "Diurno",
  NOTURNO: "Noturno",
};

export const SUPERVISION_ROLES = [
  "Supervisor",
  "Concierge",
  "Gestor",
  "Outros",
] as const;
export type SupervisionRole = (typeof SUPERVISION_ROLES)[number];

export const BLOCK_STATUSES = ["OK", "ATENCAO", "NA"] as const;
export type BlockStatus = (typeof BLOCK_STATUSES)[number];

export const BLOCK_STATUS_LABELS: Record<BlockStatus, string> = {
  OK: "OK",
  ATENCAO: "Ponto de atenção",
  NA: "N/A",
};

export type IssueStatus = "PENDENTE" | "EM_ACOMPANHAMENTO" | "RESOLVIDO";

export interface PhotoRef {
  url: string;
  name: string;
}

export interface ItemAnswer {
  status?: BlockStatus | "";
  notes?: string;
  photos?: PhotoRef[];
  reading?: string;
  quantity?: string;
  cloro?: string;
  ph?: string;
  temperatura?: string;
  firma?: string;
  atividade?: string;
  prestador?: string;
  protocolo?: string;
  descricao?: string;
  local?: string;
  issueStatus?: IssueStatus | "";
  carriedFrom?: string;
}

export interface SupervisionPayloadV2 {
  version: 2;
  answers: Record<string, ItemAnswer>;
  extraRows: Record<string, ItemAnswer[]>;
}

export interface AttentionHighlight {
  blockTitle: string;
  detail: string;
  itemId?: string;
}

export interface PreviousMeter {
  itemId: string;
  name: string;
  reading: number;
  date: string;
}

export interface CarriedIssue {
  key: string;
  descricao: string;
  local: string;
  issueStatus: IssueStatus;
}

export function emptyPayloadV2(): SupervisionPayloadV2 {
  return { version: 2, answers: {}, extraRows: {} };
}

export function emptyAnswer(): ItemAnswer {
  return { status: "", notes: "", photos: [] };
}

export function seedCarriedIssues(
  payload: SupervisionPayloadV2,
  template: SupervisionTemplate,
  issues: CarriedIssue[]
): SupervisionPayloadV2 {
  const block = template.blocks.find((b) => b.kind === "issue");
  if (!block || issues.length === 0) return payload;
  const answers = { ...payload.answers };
  for (const issue of issues) {
    const key = `${block.id}:${issue.key}`;
    if (answers[key]) continue;
    answers[key] = {
      descricao: issue.descricao,
      local: issue.local,
      issueStatus: issue.issueStatus,
      carriedFrom: issue.key,
    };
  }
  return { ...payload, answers };
}

export interface DraftHeader {
  shift: string;
  responsibleName: string;
  responsibleRole: string;
}

export function parseDraftBundle(raw: unknown): {
  payload: SupervisionPayloadV2;
  header: DraftHeader;
} {
  const payload = parsePayloadV2(raw);
  const header: DraftHeader = {
    shift: "",
    responsibleName: "",
    responsibleRole: "",
  };
  if (raw && typeof raw === "object") {
    const h = (raw as { header?: Record<string, unknown> }).header;
    if (h) {
      header.shift = typeof h.shift === "string" ? h.shift : "";
      header.responsibleName =
        typeof h.responsibleName === "string" ? h.responsibleName : "";
      header.responsibleRole =
        typeof h.responsibleRole === "string" ? h.responsibleRole : "";
    }
  }
  return { payload, header };
}

export function isSupervisionShift(value: unknown): value is SupervisionShift {
  return (
    typeof value === "string" &&
    (SUPERVISION_SHIFTS as readonly string[]).includes(value)
  );
}

export function isSupervisionRole(value: unknown): value is SupervisionRole {
  return (
    typeof value === "string" &&
    (SUPERVISION_ROLES as readonly string[]).includes(value)
  );
}

export function todayReportDate(now: Date = new Date()): Date {
  const ymd = formatExportDateYmd(now);
  return parseDateOnly(ymd) ?? new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function reportDateKey(value: string | Date): string {
  const d = parseDateOnly(value);
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export type PublicLinkStatus = "fill" | "readonly" | "expired" | "not_found";

export function resolvePublicLinkStatus(input: {
  exists: boolean;
  expiresAt: Date;
  submittedAt: Date | null;
  now?: Date;
}): PublicLinkStatus {
  if (!input.exists) return "not_found";
  const now = input.now ?? new Date();
  if (input.submittedAt) {
    if (input.expiresAt.getTime() <= now.getTime()) return "expired";
    return "readonly";
  }
  if (input.expiresAt.getTime() <= now.getTime()) return "expired";
  return "fill";
}

export function shiftLabel(shift: string): string {
  if (isSupervisionShift(shift)) return SUPERVISION_SHIFT_LABELS[shift];
  return shift || "—";
}

export function formatSupervisionSubject(
  propertyName: string,
  reportDate: Date | string,
  shift?: string
): string {
  const date = formatDateBR(reportDate);
  const parts = ["Relatório de supervisão", propertyName, date];
  if (shift) parts.push(shiftLabel(shift));
  return parts.join(" — ");
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asPhotos(value: unknown): PhotoRef[] {
  if (!Array.isArray(value)) return [];
  const out: PhotoRef[] = [];
  for (const raw of value) {
    if (!raw || typeof raw !== "object") continue;
    const row = raw as Record<string, unknown>;
    const url = asString(row.url).trim();
    if (!url) continue;
    out.push({ url, name: asString(row.name).trim() || "foto" });
  }
  return out;
}

function parseAnswer(raw: unknown): ItemAnswer {
  if (!raw || typeof raw !== "object") return {};
  const row = raw as Record<string, unknown>;
  const status =
    row.status === "OK" || row.status === "ATENCAO" || row.status === "NA"
      ? row.status
      : "";
  const issueStatus =
    row.issueStatus === "PENDENTE" ||
    row.issueStatus === "EM_ACOMPANHAMENTO" ||
    row.issueStatus === "RESOLVIDO"
      ? row.issueStatus
      : "";
  return {
    status,
    notes: asString(row.notes),
    photos: asPhotos(row.photos),
    reading: asString(row.reading),
    quantity: asString(row.quantity),
    cloro: asString(row.cloro),
    ph: asString(row.ph),
    temperatura: asString(row.temperatura),
    firma: asString(row.firma),
    atividade: asString(row.atividade),
    prestador: asString(row.prestador),
    protocolo: asString(row.protocolo),
    descricao: asString(row.descricao),
    local: asString(row.local),
    issueStatus,
    carriedFrom: asString(row.carriedFrom),
  };
}

export function isPayloadV2(raw: unknown): raw is SupervisionPayloadV2 {
  return Boolean(raw && typeof raw === "object" && (raw as { version?: number }).version === 2);
}

export function parsePayloadV2(raw: unknown): SupervisionPayloadV2 {
  if (!isPayloadV2(raw)) return emptyPayloadV2();
  const answers: Record<string, ItemAnswer> = {};
  const extraRows: Record<string, ItemAnswer[]> = {};
  if (raw.answers && typeof raw.answers === "object") {
    for (const [k, v] of Object.entries(raw.answers)) {
      answers[k] = parseAnswer(v);
    }
  }
  if (raw.extraRows && typeof raw.extraRows === "object") {
    for (const [k, v] of Object.entries(raw.extraRows)) {
      extraRows[k] = Array.isArray(v) ? v.map(parseAnswer) : [];
    }
  }
  return { version: 2, answers, extraRows };
}

export function parseNumber(value: string | undefined): number | null {
  if (!value || !value.trim()) return null;
  const n = Number(value.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

export function outOfRange(
  value: number | null,
  min?: number | null,
  max?: number | null
): boolean {
  if (value == null) return false;
  if (min != null && value < min) return true;
  if (max != null && value > max) return true;
  return false;
}

export function meterVariationAlert(
  current: number | null,
  previous: number | null,
  pct = DEFAULT_METER_VARIATION_PCT
): { alert: boolean; delta: number | null; deltaPct: number | null } {
  if (current == null || previous == null || previous === 0) {
    return { alert: false, delta: current != null && previous != null ? current - previous : null, deltaPct: null };
  }
  const delta = current - previous;
  const deltaPct = (delta / previous) * 100;
  return {
    alert: Math.abs(deltaPct) >= pct,
    delta,
    deltaPct,
  };
}

export function poolItemAutoAttention(item: TemplateItem, answer: ItemAnswer): boolean {
  const cloro = parseNumber(answer.cloro);
  const ph = parseNumber(answer.ph);
  const temp = parseNumber(answer.temperatura);
  return (
    outOfRange(cloro, item.cloroMin ?? DEFAULT_POOL_RANGES.cloroMin, item.cloroMax ?? DEFAULT_POOL_RANGES.cloroMax) ||
    outOfRange(ph, item.phMin ?? DEFAULT_POOL_RANGES.phMin, item.phMax ?? DEFAULT_POOL_RANGES.phMax) ||
    outOfRange(temp, item.tempMin ?? DEFAULT_POOL_RANGES.tempMin, item.tempMax ?? DEFAULT_POOL_RANGES.tempMax)
  );
}

export function deriveItemStatus(
  block: TemplateBlock,
  item: TemplateItem | undefined,
  answer: ItemAnswer,
  previousReading?: number | null
): BlockStatus | "" {
  if (block.kind === "pool" && item && poolItemAutoAttention(item, answer)) return "ATENCAO";
  if (block.kind === "meter" && item) {
    const v = meterVariationAlert(
      parseNumber(answer.reading),
      previousReading ?? null,
      item.variationPct ?? DEFAULT_METER_VARIATION_PCT
    );
    if (v.alert) return "ATENCAO";
  }
  if (answer.status === "ATENCAO" || answer.status === "OK" || answer.status === "NA") {
    return answer.status;
  }
  if (block.kind === "issue" && answer.issueStatus && answer.issueStatus !== "RESOLVIDO") {
    return "ATENCAO";
  }
  return "";
}

export function deriveBlockStatus(
  block: TemplateBlock,
  payload: SupervisionPayloadV2,
  previousMeters: PreviousMeter[] = []
): BlockStatus | "" {
  const answers: ItemAnswer[] = [];
  if (block.kind === "vendor" || block.kind === "ticket") {
    answers.push(...(payload.extraRows[block.id] || []));
  } else if (block.kind === "issue") {
    answers.push(...(payload.extraRows[block.id] || []));
    for (const item of block.items) {
      if (payload.answers[item.id]) answers.push(payload.answers[item.id]);
    }
    for (const [key, ans] of Object.entries(payload.answers)) {
      if (ans.carriedFrom && key.startsWith(`${block.id}:`)) answers.push(ans);
    }
  } else if (block.kind === "text") {
    const ans = payload.answers[block.id];
    return ans?.status === "ATENCAO" ? "ATENCAO" : ans?.notes?.trim() ? "OK" : "";
  } else {
    for (const item of block.items) {
      answers.push(payload.answers[item.id] || {});
    }
  }
  let any = false;
  for (const item of block.items) {
    const ans = payload.answers[item.id] || {};
    const prev = previousMeters.find((m) => m.itemId === item.id)?.reading ?? null;
    const st = deriveItemStatus(block, item, ans, prev);
    if (st === "ATENCAO") return "ATENCAO";
    if (st) any = true;
  }
  for (const ans of payload.extraRows[block.id] || []) {
    if (ans.status === "ATENCAO") return "ATENCAO";
    if (ans.issueStatus && ans.issueStatus !== "RESOLVIDO") return "ATENCAO";
    if (ans.firma || ans.prestador || ans.descricao) any = true;
  }
  return any ? "OK" : "";
}

export interface SupervisionValidationError {
  field: string;
  message: string;
}

export function validateSupervisionV2(input: {
  shift: unknown;
  responsibleName: unknown;
  responsibleRole: unknown;
  template: SupervisionTemplate;
  payload: SupervisionPayloadV2;
  previousMeters?: PreviousMeter[];
}): SupervisionValidationError[] {
  const errors: SupervisionValidationError[] = [];
  if (!isSupervisionShift(input.shift)) {
    errors.push({ field: "shift", message: "Selecione o turno (diurno ou noturno)." });
  }
  if (!asString(input.responsibleName).trim()) {
    errors.push({ field: "responsibleName", message: "Informe o nome de quem preenche." });
  }
  if (!isSupervisionRole(input.responsibleRole)) {
    errors.push({ field: "responsibleRole", message: "Selecione a função." });
  }

  for (const block of input.template.blocks) {
    if (block.kind === "checklist") {
      for (const item of block.items) {
        const ans = input.payload.answers[item.id] || {};
        if (!ans.status) {
          errors.push({
            field: item.id,
            message: `Marque o status de “${item.name}”.`,
          });
        } else if (ans.status === "ATENCAO" && !asString(ans.notes).trim()) {
          errors.push({
            field: `${item.id}.notes`,
            message: `Descreva o ponto de atenção em “${item.name}”.`,
          });
        }
      }
    }
    if (block.kind === "staff") {
      for (const item of block.items) {
        if (!asString(input.payload.answers[item.id]?.quantity).trim()) {
          errors.push({
            field: item.id,
            message: `Informe a quantidade de “${item.name}”.`,
          });
        }
      }
    }
    if (block.kind === "meter") {
      for (const item of block.items) {
        const ans = input.payload.answers[item.id] || {};
        if (parseNumber(ans.reading) == null) {
          errors.push({
            field: item.id,
            message: `Informe a leitura de “${item.name}”.`,
          });
        }
      }
    }
    if (block.kind === "pool") {
      for (const item of block.items) {
        const ans = input.payload.answers[item.id] || {};
        if (
          parseNumber(ans.cloro) == null ||
          parseNumber(ans.ph) == null ||
          parseNumber(ans.temperatura) == null
        ) {
          errors.push({
            field: item.id,
            message: `Informe cloro, pH e temperatura de “${item.name}”.`,
          });
        }
        if (poolItemAutoAttention(item, ans) && !asString(ans.notes).trim()) {
          errors.push({
            field: `${item.id}.notes`,
            message: `Valor fora da faixa em “${item.name}” — descreva o ponto de atenção.`,
          });
        }
      }
    }
    if (block.kind === "issue") {
      const carried = Object.entries(input.payload.answers).filter(
        ([, a]) => a.carriedFrom
      );
      for (const [key, ans] of carried) {
        if (!ans.issueStatus) {
          errors.push({
            field: key,
            message: "Atualize o status das pendências anteriores.",
          });
        }
      }
    }
  }
  return errors;
}

export function collectAttentionHighlightsV2(
  template: SupervisionTemplate,
  payload: SupervisionPayloadV2,
  previousMeters: PreviousMeter[] = []
): AttentionHighlight[] {
  const out: AttentionHighlight[] = [];
  for (const block of template.blocks) {
    if (deriveBlockStatus(block, payload, previousMeters) !== "ATENCAO") continue;
    if (block.kind === "text") {
      const notes = payload.answers[block.id]?.notes?.trim();
      if (notes) out.push({ blockTitle: block.title, detail: notes });
      continue;
    }
    for (const item of block.items) {
      const ans = payload.answers[item.id] || {};
      const prev = previousMeters.find((m) => m.itemId === item.id)?.reading ?? null;
      const st = deriveItemStatus(block, item, ans, prev);
      if (st !== "ATENCAO") continue;
      const extra = [ans.notes, ans.reading, ans.cloro && `Cloro ${ans.cloro}`]
        .filter(Boolean)
        .join(" — ");
      out.push({
        blockTitle: block.title,
        detail: extra ? `${item.name}: ${extra}` : item.name,
        itemId: item.id,
      });
    }
    for (const ans of payload.extraRows[block.id] || []) {
      if (ans.status !== "ATENCAO" && ans.issueStatus !== "PENDENTE" && ans.issueStatus !== "EM_ACOMPANHAMENTO") {
        continue;
      }
      const label = ans.descricao || ans.firma || ans.prestador || "Item";
      out.push({
        blockTitle: block.title,
        detail: ans.notes ? `${label}: ${ans.notes}` : label,
      });
    }
    for (const [key, ans] of Object.entries(payload.answers)) {
      if (!ans.carriedFrom || ans.issueStatus === "RESOLVIDO") continue;
      if (ans.issueStatus === "PENDENTE" || ans.issueStatus === "EM_ACOMPANHAMENTO") {
        out.push({
          blockTitle: block.title,
          detail: ans.descricao || "Pendência em aberto",
          itemId: key,
        });
      }
    }
  }
  return out;
}

export function collectAllPhotosV2(
  template: SupervisionTemplate,
  payload: SupervisionPayloadV2
): { label: string; photos: PhotoRef[] }[] {
  const groups: { label: string; photos: PhotoRef[] }[] = [];
  const push = (label: string, photos?: PhotoRef[]) => {
    if (photos?.length) groups.push({ label, photos });
  };
  for (const block of template.blocks) {
    if (block.kind === "text") {
      push(block.title, payload.answers[block.id]?.photos);
      continue;
    }
    for (const item of block.items) {
      push(`${block.title} — ${item.name}`, payload.answers[item.id]?.photos);
    }
    (payload.extraRows[block.id] || []).forEach((ans, i) => {
      push(
        `${block.title} — ${ans.firma || ans.prestador || ans.descricao || `Item ${i + 1}`}`,
        ans.photos
      );
    });
    for (const [key, ans] of Object.entries(payload.answers)) {
      if (ans.carriedFrom) push(`${block.title} — ${ans.descricao || key}`, ans.photos);
    }
  }
  return groups;
}

export function blockProgress(
  template: SupervisionTemplate,
  payload: SupervisionPayloadV2
): { done: number; total: number } {
  const named = template.blocks.filter(
    (b) => b.kind === "checklist" || b.kind === "staff" || b.kind === "meter" || b.kind === "pool"
  );
  let done = 0;
  for (const block of named) {
    const complete = block.items.every((item) => {
      const ans = payload.answers[item.id] || {};
      if (block.kind === "checklist") return Boolean(ans.status);
      if (block.kind === "staff") return Boolean(ans.quantity?.trim());
      if (block.kind === "meter") return parseNumber(ans.reading) != null;
      if (block.kind === "pool") {
        return (
          parseNumber(ans.cloro) != null &&
          parseNumber(ans.ph) != null &&
          parseNumber(ans.temperatura) != null
        );
      }
      return true;
    });
    if (complete && (block.items.length === 0 || complete)) done += 1;
  }
  const extra = template.blocks.filter(
    (b) => b.kind === "vendor" || b.kind === "ticket" || b.kind === "issue" || b.kind === "text"
  );
  return { done: done + extra.length, total: template.blocks.length };
}

export function extractPreviousMeters(
  template: SupervisionTemplate,
  payload: SupervisionPayloadV2,
  date: string
): PreviousMeter[] {
  const out: PreviousMeter[] = [];
  for (const block of template.blocks.filter((b) => b.kind === "meter")) {
    for (const item of block.items) {
      const n = parseNumber(payload.answers[item.id]?.reading);
      if (n == null) continue;
      out.push({ itemId: item.id, name: item.name, reading: n, date });
    }
  }
  return out;
}

export function extractOpenIssues(
  template: SupervisionTemplate,
  payload: SupervisionPayloadV2
): CarriedIssue[] {
  const out: CarriedIssue[] = [];
  for (const block of template.blocks.filter((b) => b.kind === "issue")) {
    for (const ans of payload.extraRows[block.id] || []) {
      if (!ans.descricao?.trim()) continue;
      if (ans.issueStatus === "RESOLVIDO") continue;
      out.push({
        key: `carry-${block.id}-${ans.descricao.slice(0, 24)}`,
        descricao: ans.descricao.trim(),
        local: ans.local || "",
        issueStatus: ans.issueStatus === "EM_ACOMPANHAMENTO" ? "EM_ACOMPANHAMENTO" : "PENDENTE",
      });
    }
    for (const [key, ans] of Object.entries(payload.answers)) {
      if (!ans.descricao?.trim() || ans.issueStatus === "RESOLVIDO") continue;
      if (!ans.carriedFrom && !template.blocks.some((b) => b.id === key)) {
        /* skip non-issue */
      }
      if (ans.carriedFrom || ans.issueStatus) {
        out.push({
          key,
          descricao: ans.descricao.trim(),
          local: ans.local || "",
          issueStatus: ans.issueStatus === "EM_ACOMPANHAMENTO" ? "EM_ACOMPANHAMENTO" : "PENDENTE",
        });
      }
    }
  }
  return out;
}

export function formatExpiresLabel(iso: string): string {
  return formatDateTimeBR(iso);
}

/** Compat: relatórios v1 ainda podem existir. */
export function parseAnyTemplate(raw: unknown): SupervisionTemplate {
  return parseTemplate(raw);
}

export function hourInSaoPaulo(now = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  return Number(parts.find((p) => p.type === "hour")?.value || 0);
}
