import { startOfDay } from "./demand";

/** Dias antes do vencimento para considerar "a vencer" na tela. */
export const DOC_DUE_SOON_DAYS = 30;

export type DocKind = "document" | "contract";

export type DocValidityStatus = "NONE" | "VALID" | "DUE_SOON" | "EXPIRED";

export const DOC_KIND_LABEL: Record<DocKind, string> = {
  document: "Documento",
  contract: "Contrato",
};

export const DOC_VALIDITY_CONFIG: Record<
  DocValidityStatus,
  { label: string; bgClass: string; textClass: string }
> = {
  NONE: {
    label: "Sem validade",
    bgClass: "bg-bg-soft",
    textClass: "text-text-muted",
  },
  VALID: {
    label: "Vigente",
    bgClass: "bg-teal-50",
    textClass: "text-teal-700",
  },
  DUE_SOON: {
    label: "A vencer",
    bgClass: "bg-amber-50",
    textClass: "text-amber-700",
  },
  EXPIRED: {
    label: "Vencido",
    bgClass: "bg-red-50",
    textClass: "text-red-700",
  },
};

export function normalizeDocKind(raw: unknown): DocKind {
  return raw === "contract" ? "contract" : "document";
}

export function getDocValidityStatus(
  validUntil: string | Date | null | undefined,
  reference: Date = new Date()
): DocValidityStatus {
  if (!validUntil) return "NONE";
  const due = new Date(validUntil).getTime();
  if (Number.isNaN(due)) return "NONE";
  const today = startOfDay(reference).getTime();
  if (due < today) return "EXPIRED";
  const limit = today + DOC_DUE_SOON_DAYS * 24 * 60 * 60 * 1000;
  if (due <= limit) return "DUE_SOON";
  return "VALID";
}

export type DocsValidityCounts = {
  valid: number;
  dueSoon: number;
  expired: number;
};

/** Conta só itens com data de validade (ignora “sem validade”). */
export function summarizeDocsValidity(
  docs: Array<{ validUntil: Date | string | null | undefined }>,
  reference: Date = new Date()
): DocsValidityCounts {
  let valid = 0;
  let dueSoon = 0;
  let expired = 0;
  for (const doc of docs) {
    const status = getDocValidityStatus(doc.validUntil, reference);
    if (status === "VALID") valid += 1;
    else if (status === "DUE_SOON") dueSoon += 1;
    else if (status === "EXPIRED") expired += 1;
  }
  return { valid, dueSoon, expired };
}

const RISK_ORDER: Record<"EXPIRED" | "DUE_SOON", number> = {
  EXPIRED: 0,
  DUE_SOON: 1,
};

export function isDocAtRisk(
  status: DocValidityStatus
): status is "EXPIRED" | "DUE_SOON" {
  return status === "EXPIRED" || status === "DUE_SOON";
}

/** Vencidos primeiro, depois a vencer; ambos pela data mais antiga. */
export function compareDocsByRisk(
  a: { status: "EXPIRED" | "DUE_SOON"; validUntil: Date | string },
  b: { status: "EXPIRED" | "DUE_SOON"; validUntil: Date | string }
): number {
  const oa = RISK_ORDER[a.status];
  const ob = RISK_ORDER[b.status];
  if (oa !== ob) return oa - ob;
  return new Date(a.validUntil).getTime() - new Date(b.validUntil).getTime();
}
