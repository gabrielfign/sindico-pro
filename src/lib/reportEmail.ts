import { BRAND } from "@/lib/brand";
import type { BoardSummary, DemandLike } from "@/lib/demand";
import { DUE_SOON_DAYS, getDemandStatus } from "@/lib/demand";
import type { EffortBreakdown } from "@/lib/effort";
import { formatDateBR } from "@/lib/formatDate";

export interface PendingEmailDemand extends DemandLike {
  description?: string | null;
  dueDate?: string | Date | null;
}

export interface BuildPendingEmailInput {
  propertyName: string;
  periodLabel: string;
  summary: BoardSummary;
  demands: PendingEmailDemand[];
  senderName: string;
  maxOverdue?: number;
}

export interface BuildEffortEmailInput {
  propertyName: string;
  periodLabel: string;
  effort: EffortBreakdown;
  visitCount: number;
  meetingCount: number;
  followUpCount: number;
  senderName: string;
}

export interface BuildVisitEmailInput {
  propertyName: string;
  visitDateLabel: string;
  agendaTypeLabel: string;
  title?: string;
  summary: string;
  itemCount: number;
  photoCount: number;
  senderName: string;
  /** Itens destacados (categoria + comentário curto); sem fotos. */
  highlightItems?: { category: string; description?: string }[];
  maxHighlights?: number;
}

export interface DocumentsIndexCounts {
  total: number;
  valid: number;
  dueSoon: number;
  expired: number;
}

export interface BuildDocumentsIndexEmailInput {
  propertyName: string;
  /** Aba atual: contratos ou documentos. */
  kind: "contract" | "document";
  counts: DocumentsIndexCounts;
  items: {
    title: string;
    statusLabel: string;
    validUntilLabel: string;
  }[];
  senderName: string;
  maxItems?: number;
}

export interface BuiltEmail {
  subject: string;
  body: string;
}

/** Assinatura institucional (mailto = texto; logo só com e-mail HTML futuro). */
export const BRAND_EMAIL_SIGNATURE_ORG =
  `${BRAND.name} — ${BRAND.slogan}`;

function signatureBlock(senderName: string): string[] {
  return [
    `Atenciosamente,`,
    senderName.trim() || `Equipe ${BRAND.name}`,
    BRAND_EMAIL_SIGNATURE_ORG,
  ];
}

function overdueLines(
  demands: PendingEmailDemand[],
  max: number
): string[] {
  const overdue = demands
    .filter((d) => getDemandStatus(d) === "OVERDUE")
    .sort((a, b) => {
      const da = a.dueDate ? new Date(a.dueDate).getTime() : 0;
      const db = b.dueDate ? new Date(b.dueDate).getTime() : 0;
      return da - db;
    })
    .slice(0, max);

  return overdue.map((d, i) => {
    const desc = (d.description || d.category || "Demanda").trim();
    const due = d.dueDate ? formatDateBR(d.dueDate) : "—";
    return `${i + 1}. ${desc} (venc. ${due})`;
  });
}

/**
 * Template do Relatório de Pendências / acompanhamento
 * (refinamento 17 — tom formal, sem instrução interna).
 */
export function buildPendingReportEmail(
  input: BuildPendingEmailInput
): BuiltEmail {
  const max = input.maxOverdue ?? 5;
  const { summary } = input;
  const lines = overdueLines(input.demands, max);

  const subject = `Pendências — ${input.propertyName} — ${input.periodLabel}`;

  const doingHint =
    summary.dueSoon > 0
      ? ` (${summary.dueSoon} com vencimento em até ${DUE_SOON_DAYS} dias)`
      : "";

  const bodyParts = [
    `Olá,`,
    ``,
    `Segue o relatório de acompanhamento do ${input.propertyName} referente a ${input.periodLabel}, com o detalhamento em PDF anexo.`,
    ``,
    `Panorama do período`,
    `• Demandas vencidas: ${summary.overdue}`,
    `• Em andamento: ${summary.doing}${doingHint}`,
    `• Concluídas: ${summary.done}`,
  ];

  if (lines.length > 0) {
    bodyParts.push(``, `Demandas críticas vencidas`, ...lines);
  } else if (summary.overdue === 0) {
    bodyParts.push(``, `Não há demandas vencidas no momento.`);
  }

  bodyParts.push(
    ``,
    `Recomendação`,
    summary.overdue > 0
      ? `Priorizar a tratativa dos itens vencidos nesta semana. O detalhamento técnico e as evidências constam no anexo.`
      : `Manter o acompanhamento das demandas em andamento. O detalhamento técnico e as evidências constam no anexo.`,
    ``,
    `Permaneço à disposição.`,
    ``,
    ...signatureBlock(input.senderName)
  );

  return { subject, body: bodyParts.join("\n") };
}

/**
 * Template do Relatório de esforço — mesmo tom/assinatura do refinamento 17.
 */
export function buildEffortReportEmail(
  input: BuildEffortEmailInput
): BuiltEmail {
  const subject = `Relatório de esforço — ${input.propertyName} — ${input.periodLabel}`;

  const topicLines = input.effort.slices
    .filter((s) => s.weight > 0)
    .map(
      (s) =>
        `• ${s.topic.label}: ${Math.round(s.percent)}% (${s.count} ite${
          s.count === 1 ? "m" : "ns"
        })`
    );

  const bodyParts = [
    `Olá,`,
    ``,
    `Segue o relatório de esforço do ${input.propertyName} referente a ${input.periodLabel}, com o detalhamento em PDF anexo.`,
    ``,
    `Panorama do período`,
    `• Visitas / relatórios: ${input.visitCount}`,
    `• Acompanhamentos: ${input.followUpCount}`,
    `• Reuniões: ${input.meetingCount}`,
    `• Itens registrados: ${input.effort.totalItems}`,
  ];

  if (topicLines.length > 0) {
    bodyParts.push(``, `Esforço por categoria`, ...topicLines);
  }

  if (input.effort.dominant && input.effort.dominant.weight > 0) {
    bodyParts.push(
      ``,
      `Recomendação`,
      `Maior esforço no período: ${input.effort.dominant.topic.label} (${Math.round(
        input.effort.dominant.percent
      )}%). O detalhamento consta no anexo.`
    );
  } else {
    bodyParts.push(
      ``,
      `Recomendação`,
      `O detalhamento do esforço por categoria consta no anexo.`
    );
  }

  bodyParts.push(
    ``,
    `Permaneço à disposição.`,
    ``,
    ...signatureBlock(input.senderName)
  );

  return { subject, body: bodyParts.join("\n") };
}

/**
 * Template do relatório individual de visita / acompanhamento
 * (refinamento 17 — tom formal; fotos só no PDF anexo).
 */
export function buildVisitReportEmail(
  input: BuildVisitEmailInput
): BuiltEmail {
  const max = input.maxHighlights ?? 5;
  const titleBit = input.title?.trim();
  const subject = titleBit
    ? `Acompanhamento — ${input.propertyName} — ${input.visitDateLabel} — ${titleBit}`
    : `Acompanhamento — ${input.propertyName} — ${input.visitDateLabel}`;

  const photoHint =
    input.photoCount > 0
      ? ` As evidências fotográficas constam no PDF anexo.`
      : "";

  const bodyParts = [
    `Olá,`,
    ``,
    `Segue o relatório de acompanhamento do ${input.propertyName} referente a ${input.visitDateLabel}, com o detalhamento em PDF anexo.`,
    ``,
    `Panorama da visita`,
    `• Tipo: ${input.agendaTypeLabel}`,
    `• Itens registrados: ${input.itemCount}`,
  ];

  if (input.photoCount > 0) {
    bodyParts.push(
      `• Evidências fotográficas: ${input.photoCount} (somente no PDF)`
    );
  }

  const summary = input.summary.trim();
  if (summary) {
    bodyParts.push(``, `Resumo do que foi feito`, summary);
  }

  const highlights = (input.highlightItems || [])
    .filter((h) => h.category.trim())
    .slice(0, max);
  if (highlights.length > 0) {
    bodyParts.push(
      ``,
      `Itens observados`,
      ...highlights.map((h, i) => {
        const note = h.description?.trim();
        return note
          ? `${i + 1}. ${h.category}: ${note}`
          : `${i + 1}. ${h.category}`;
      })
    );
  }

  bodyParts.push(
    ``,
    `Recomendação`,
    `Avaliar o detalhamento técnico no anexo e priorizar eventuais encaminhamentos com prazo.${photoHint}`,
    ``,
    `Permaneço à disposição.`,
    ``,
    ...signatureBlock(input.senderName)
  );

  return { subject, body: bodyParts.join("\n") };
}

/**
 * Template do índice de Contratos ou Documentos (vigência).
 * Não anexa arquivos — só o PDF-resumo.
 */
export function buildDocumentsIndexEmail(
  input: BuildDocumentsIndexEmailInput
): BuiltEmail {
  const isContract = input.kind === "contract";
  const kindLabel = isContract ? "Contratos" : "Documentos";
  const kindLower = isContract ? "contratos" : "documentos";
  const subject = `${kindLabel} — ${input.propertyName} — vigência`;

  const { counts } = input;
  const bodyParts = [
    `Olá,`,
    ``,
    `Segue o índice de ${kindLower} do ${input.propertyName}, com o detalhamento de vigência em PDF anexo.`,
    ``,
    `Panorama de vigência`,
    `• Total: ${counts.total}`,
    `• Vigentes: ${counts.valid}`,
    `• A vencer (até 30 dias): ${counts.dueSoon}`,
    `• Vencidos: ${counts.expired}`,
  ];

  const max = input.maxItems ?? 8;
  const critical = input.items
    .filter(
      (i) =>
        i.statusLabel === "Vencido" || i.statusLabel === "A vencer"
    )
    .slice(0, max);

  if (critical.length > 0) {
    bodyParts.push(
      ``,
      `Itens que merecem atenção`,
      ...critical.map(
        (i, idx) =>
          `${idx + 1}. ${i.title} — ${i.statusLabel} (val. ${i.validUntilLabel})`
      )
    );
  } else if (counts.expired === 0 && counts.dueSoon === 0) {
    bodyParts.push(
      ``,
      `Não há ${kindLower} vencidos ou a vencer no momento.`
    );
  }

  bodyParts.push(
    ``,
    `Recomendação`,
    counts.expired > 0
      ? `Priorizar a renovação ou substituição dos itens vencidos. O índice completo consta no anexo.`
      : counts.dueSoon > 0
        ? `Acompanhar os itens a vencer e programar renovação com antecedência. O índice completo consta no anexo.`
        : `Manter o acompanhamento da vigência. O índice completo consta no anexo.`,
    ``,
    `Permaneço à disposição.`,
    ``,
    ...signatureBlock(input.senderName)
  );

  return { subject, body: bodyParts.join("\n") };
}

export interface BuildManagementReportEmailInput {
  propertyName: string;
  periodLabel: string;
  occupancyRate: number;
  activeCompanies: number;
  realizedBRL: string;
  deviationPct: string;
  recommendations?: { title: string }[];
  senderName: string;
  maxRecommendations?: number;
}

/**
 * Template do Relatório gerencial mensal — mesmo tom/assinatura dos demais.
 */
export function buildManagementReportEmail(
  input: BuildManagementReportEmailInput
): BuiltEmail {
  const subject = `Relatório gerencial — ${input.propertyName} — ${input.periodLabel}`;
  const occupancy = input.occupancyRate.toLocaleString("pt-BR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  const recs = (input.recommendations ?? []).slice(
    0,
    input.maxRecommendations ?? 3
  );

  const bodyParts = [
    `Olá,`,
    ``,
    `Segue o relatório gerencial do ${input.propertyName} referente a ${input.periodLabel}, com o detalhamento em PDF anexo.`,
    ``,
    `Panorama do período`,
    `• Ocupação: ${occupancy}%`,
    `• Empresas ativas: ${input.activeCompanies}`,
    `• Realizado: ${input.realizedBRL} (desvio ${input.deviationPct})`,
  ];

  if (recs.length > 0) {
    bodyParts.push(
      ``,
      `Destaques`,
      ...recs.map((r) => `• ${r.title}`)
    );
  }

  bodyParts.push(
    ``,
    `Recomendação`,
    `O detalhamento operacional, financeiro e de consumo consta no anexo.`,
    ``,
    `Permaneço à disposição.`,
    ``,
    ...signatureBlock(input.senderName)
  );

  return { subject, body: bodyParts.join("\n") };
}

/** Monta URL mailto: (Para + assunto + corpo). */
export function buildMailtoUrl(opts: {
  to: string[];
  subject: string;
  body: string;
}): string {
  const to = opts.to
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean)
    .join(",");
  const params = new URLSearchParams();
  params.set("subject", opts.subject);
  params.set("body", opts.body);
  const qs = params.toString().replace(/\+/g, "%20");
  return `mailto:${to}?${qs}`;
}
