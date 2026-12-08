/**
 * Nomenclatura padrão de exportação PDF (item 16 dos refinamentos).
 *
 * Padrão: `Sindico Pro - [Ativo] - [Tipo] - [AAAA-MM-DD].pdf`
 *
 * Use sempre estes helpers em Imprimir/Salvar PDF e em qualquer
 * `download=` / Content-Disposition futuro — não inventar nomes ad hoc.
 */

export const BRAND_EXPORT_PREFIX = "Sindico Pro";

/** Tipos de relatório já usados no portal (extensível). */
export const BRAND_REPORT_TYPES = {
  PENDING: "Pendências",
  EFFORT: "Relatório de esforço",
  MANAGEMENT: "Relatório Gerencial",
  VISIT: "Acompanhamento",
  CONTRACTS: "Contratos",
  DOCUMENTS: "Documentos",
  SUPERVISION: "Supervisão",
} as const;

export type BrandReportType =
  | (typeof BRAND_REPORT_TYPES)[keyof typeof BRAND_REPORT_TYPES]
  | string;

export interface BuildBrandExportNameInput {
  /** Nome do empreendimento / ativo. */
  propertyName: string;
  /** Tipo do relatório (ex.: Pendências, Relatório Gerencial). */
  reportType: BrandReportType;
  /** Data do arquivo; default = hoje (fuso America/Sao_Paulo). */
  date?: Date;
}

/** Remove/substitui caracteres inválidos em nomes de arquivo. */
export function sanitizeFileNameSegment(value: string): string {
  const cleaned = String(value || "")
    .replace(/[\/\\:\*\?"<>\|]+/g, "-")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/-+/g, "-")
    .trim()
    .replace(/^\.+|\.+$/g, "");
  return cleaned || "Sem-nome";
}

/** Data `AAAA-MM-DD` no fuso operacional (America/Sao_Paulo). */
export function formatExportDateYmd(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Nome base sem extensão (para `document.title` no diálogo de impressão). */
export function buildBrandPdfBaseName(input: BuildBrandExportNameInput): string {
  const asset = sanitizeFileNameSegment(input.propertyName);
  const type = sanitizeFileNameSegment(input.reportType);
  const ymd = formatExportDateYmd(input.date);
  return `${BRAND_EXPORT_PREFIX} - ${asset} - ${type} - ${ymd}`;
}

/** Nome completo com `.pdf` (para atributo `download` / headers). */
export function buildBrandPdfFileName(input: BuildBrandExportNameInput): string {
  return `${buildBrandPdfBaseName(input)}.pdf`;
}

/**
 * Define o título do documento, abre o diálogo de impressão/PDF e restaura
 * o título depois. Chrome/Edge usam `document.title` como nome sugerido.
 */
export function printAsBrandPdf(input: BuildBrandExportNameInput): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  const previous = document.title;
  document.title = buildBrandPdfBaseName(input);
  const restore = () => {
    document.title = previous;
    window.removeEventListener("focus", restore);
    window.removeEventListener("afterprint", restore);
  };
  window.addEventListener("afterprint", restore);
  window.addEventListener("focus", restore);
  window.print();
  // Fallback se afterprint não disparar (alguns browsers).
  window.setTimeout(restore, 2000);
}
