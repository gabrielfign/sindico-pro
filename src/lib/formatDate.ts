/**
 * Formatação de datas no padrão brasileiro (dia/mês/ano).
 * Evita o bug clássico de `new Date("YYYY-MM-DD")` cair em UTC e mudar o dia.
 */

const MONTHS_PT: Record<string, number> = {
  janeiro: 1,
  jan: 1,
  fevereiro: 2,
  fev: 2,
  marco: 3,
  março: 3,
  mar: 3,
  abril: 4,
  abr: 4,
  maio: 5,
  mai: 5,
  junho: 6,
  jun: 6,
  julho: 7,
  jul: 7,
  agosto: 8,
  ago: 8,
  setembro: 9,
  set: 9,
  outubro: 10,
  out: 10,
  novembro: 11,
  nov: 11,
  dezembro: 12,
  dez: 12,
};

function validYmd(year: number, month: number, day: number): Date | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return d;
}

/** Indica prazo/demanda no passado (ditado ou texto livre). */
export function hasPastDateHint(text: string): boolean {
  return /\b(vencid[oa]s?|atrasad[oa]s?|desde\s+(o\s+)?dia|desde\s+\d|em\s+atraso|overdue|j[aá]\s+venc)\b/i.test(
    text
  );
}

export interface ParseDateOnlyOptions {
  /** Para prazos vencidos: prefere data no passado quando o ano está omitido. */
  preferPast?: boolean;
}

/** DD/MM sem ano → ano inferido conforme contexto (futuro vs vencido). */
function resolveYearForDayMonth(
  day: number,
  month: number,
  reference: Date = new Date(),
  opts?: ParseDateOnlyOptions
): number {
  const y = reference.getFullYear();
  const candidate = new Date(y, month - 1, day);
  const diffDays =
    (candidate.getTime() - reference.getTime()) / (24 * 60 * 60 * 1000);

  if (opts?.preferPast) {
    if (diffDays > 0) return y - 1;
    return y;
  }

  if (diffDays < -60) return y + 1;
  return y;
}

/**
 * Parse flexível para IA / áudio / digitação:
 * YYYY-MM-DD, DD/MM/YYYY, DD/MM, "20 de julho", "dia 20/07", etc.
 */
export function parseDateOnly(
  value: string | Date | null | undefined,
  reference: Date = new Date(),
  opts?: ParseDateOnlyOptions
): Date | null {
  if (value == null || value === "") return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const s = String(value).trim();
  if (!s) return null;

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) {
    return validYmd(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  const brFull = /^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/.exec(s);
  if (brFull) {
    return validYmd(Number(brFull[3]), Number(brFull[2]), Number(brFull[1]));
  }

  // DD/MM ou DD-MM (comum em fala/transcrição)
  const brShort = /^(\d{1,2})[\/\-.](\d{1,2})$/.exec(s);
  if (brShort) {
    const day = Number(brShort[1]);
    const month = Number(brShort[2]);
    const year = resolveYearForDayMonth(day, month, reference, opts);
    return validYmd(year, month, day);
  }

  // "20 de julho" / "20 de julho de 2026" / "dia 20 de julho"
  const named =
    /^(?:dia\s+)?(\d{1,2})\s+de\s+([a-zçãé]+)(?:\s+de\s+(\d{4}))?$/i.exec(
      s.normalize("NFC")
    );
  if (named) {
    const day = Number(named[1]);
    const monthKey = named[2]
      .toLowerCase()
      .normalize("NFD")
      // Remove diacríticos (compatível com target ES5 do Next)
      .replace(/[\u0300-\u036f]/g, "");
    const month =
      MONTHS_PT[named[2].toLowerCase()] ||
      MONTHS_PT[monthKey] ||
      MONTHS_PT[monthKey.slice(0, 3)];
    if (month) {
      const year = named[3]
        ? Number(named[3])
        : resolveYearForDayMonth(day, month, reference, opts);
      return validYmd(year, month, day);
    }
  }

  // "dia 20" sozinho — dia do mês vigente / próximo
  const dayOnly = /^(?:dia\s+)?(\d{1,2})$/i.exec(s);
  if (dayOnly) {
    const day = Number(dayOnly[1]);
    const month = reference.getMonth() + 1;
    const year = resolveYearForDayMonth(day, month, reference, opts);
    return validYmd(year, month, day);
  }

  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Extrai a primeira data reconhecível de um trecho de texto livre. */
export function extractFirstDateFromText(
  text: string,
  reference: Date = new Date(),
  opts?: ParseDateOnlyOptions
): Date | null {
  if (!text) return null;
  const preferPast = opts?.preferPast ?? hasPastDateHint(text);
  const parseOpts: ParseDateOnlyOptions = { preferPast };

  const patterns: RegExp[] = [
    /\b(?:desde|vencid[oa]\s+(?:desde|em)?|atrasad[oa]\s+(?:desde|em)?)\s*(?:o\s+dia\s+)?(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4})\b/i,
    /\b(?:desde|vencid[oa]\s+(?:desde|em)?|atrasad[oa]\s+(?:desde|em)?)\s*(?:o\s+dia\s+)?(\d{1,2}[\/\-.]\d{1,2})\b/i,
    /\b(\d{4}-\d{2}-\d{2})\b/,
    /\b(\d{1,2}[\/\-.]\d{1,2}[\/\-.]\d{4})\b/,
    /\b(\d{1,2}[\/\-.]\d{1,2})\b/,
    /\b(?:dia\s+)?(\d{1,2}\s+de\s+[a-zçãé]+(?:\s+de\s+\d{4})?)\b/i,
  ];
  for (const re of patterns) {
    const m = re.exec(text);
    if (!m) continue;
    const parsed = parseDateOnly(m[1], reference, parseOpts);
    if (parsed) return parsed;
  }
  return null;
}

export function toISODateLocal(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Converte DD/MM/AAAA → YYYY-MM-DD (ou null se inválido). */
export function brToISO(br: string): string | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br.trim());
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  const d = new Date(year, month - 1, day);
  if (
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day
  ) {
    return null;
  }
  return toISODateLocal(d);
}

/** YYYY-MM-DD → DD/MM/AAAA */
export function isoToBR(iso: string): string {
  const d = parseDateOnly(iso);
  if (!d) return "";
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

/** Exibe DD/MM/AAAA (sempre dia/mês/ano, sem depender do locale do SO). */
export function formatDateBR(
  value: string | Date | null | undefined,
  empty = "—"
): string {
  const d = parseDateOnly(value);
  if (!d) return empty;
  const day = String(d.getDate()).padStart(2, "0");
  const month = String(d.getMonth() + 1).padStart(2, "0");
  return `${day}/${month}/${d.getFullYear()}`;
}

/** Exibe DD/MM/AAAA HH:mm */
export function formatDateTimeBR(
  value: string | Date | null | undefined,
  empty = "—"
): string {
  if (value == null || value === "") return empty;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return empty;
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Sao_Paulo",
  }).format(d);
}

/** Máscara leve enquanto digita: só dígitos → DD/MM/AAAA */
export function maskDateBRInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}
