import { BRAND } from "@/lib/brand";
import { formatDateBR, formatDateTimeBR } from "@/lib/formatDate";
import type { BuiltEmail } from "@/lib/reportEmail";
import {
  formatSupervisionSubject,
  shiftLabel,
  type AttentionHighlight,
} from "@/lib/supervision";

const NAVY = "#0F1E2E";
const ACCENT = "#16375E"; // azul-marinho Sindico Pro (D5)
const ORG = `${BRAND.name} | ${BRAND.slogan}`;
const SITE = BRAND.siteLabel;
const SITE_URL = BRAND.site;

export interface SupervisionHtmlEmail extends BuiltEmail {
  html: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function wrapHtml(inner: string, logoUrl: string): string {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sindico Pro</title>
</head>
<body style="margin:0;padding:0;background:#F4F4F1;font-family:Arial,Helvetica,sans-serif;color:#1A2332;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F4F1;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="560" cellspacing="0" cellpadding="0" style="max-width:560px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #E8EBE3;">
          <tr>
            <td style="background:${NAVY};padding:20px 28px;">
              <img src="${escapeHtml(logoUrl)}" alt="Sindico Pro" width="40" height="40" style="display:block;border:0;">
              <p style="margin:10px 0 0;color:#ffffff;font-size:13px;letter-spacing:0.12em;text-transform:uppercase;">${ORG}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;">
              ${inner}
            </td>
          </tr>
          <tr>
            <td style="padding:20px 28px;background:#FAFAF7;border-top:1px solid #E8EBE3;font-size:13px;color:#4A5568;line-height:1.5;">
              Atenciosamente,<br>
              <strong style="color:${NAVY};">${ORG}</strong><br>
              <a href="${SITE_URL}" style="color:${ACCENT};">${SITE}</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildSupervisionRequestEmail(input: {
  propertyName: string;
  reportDate: Date | string;
  formUrl: string;
  logoUrl: string;
  recipientName?: string;
  expiresAt: Date | string;
}): SupervisionHtmlEmail {
  const dateLabel = formatDateBR(input.reportDate);
  const expiresLabel = formatDateTimeBR(input.expiresAt);
  const subject = formatSupervisionSubject(input.propertyName, input.reportDate);
  const hello = input.recipientName?.trim()
    ? `Olá, ${input.recipientName.trim()},`
    : "Olá,";

  const html = wrapHtml(
    `
      <p style="margin:0 0 16px;font-size:16px;">${escapeHtml(hello)}</p>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.55;">
        O Sindico Pro solicita o preenchimento do relatório diário de supervisão de
        <strong>${escapeHtml(input.propertyName)}</strong>, referente a
        <strong>${escapeHtml(dateLabel)}</strong>.
      </p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.55;">
        Preencha pelo celular ou computador. O envio é único. O link expira em
        <strong>${escapeHtml(expiresLabel)}</strong>.
      </p>
      <p style="margin:0 0 24px;">
        <a href="${escapeHtml(input.formUrl)}"
           style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">
          Preencher relatório
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#4A5568;">
        Depois de enviar, você poderá baixar o PDF para compartilhar.
      </p>
    `,
    input.logoUrl
  );

  const text = [
    hello,
    "",
    `O Sindico Pro solicita o preenchimento do relatório diário de supervisão de ${input.propertyName}, referente a ${dateLabel}.`,
    "",
    "Preencha pelo celular ou computador. O envio é único.",
    `O link expira em ${expiresLabel}.`,
    "",
    `Preencher relatório: ${input.formUrl}`,
    "",
    "Atenciosamente,",
    ORG,
    SITE,
  ].join("\n");

  return { subject, body: text, html };
}

export function buildSupervisionReceivedEmail(input: {
  propertyName: string;
  reportDate: Date | string;
  shift: string;
  responsibleName: string;
  highlights: AttentionHighlight[];
  portalUrl: string;
  logoUrl: string;
  submittedAt: Date | string;
}): SupervisionHtmlEmail {
  const hasAlert = input.highlights.length > 0;
  const subject = hasAlert
    ? `⚠ Ponto de atenção — ${formatSupervisionSubject(input.propertyName, input.reportDate, input.shift)}`
    : formatSupervisionSubject(input.propertyName, input.reportDate, input.shift);

  const highlightHtml =
    input.highlights.length > 0
      ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 20px;background:#FFF8E1;border:1px solid #EAB308;border-radius:10px;">
          <tr><td style="padding:14px 16px;">
            <p style="margin:0 0 8px;font-weight:700;color:${NAVY};">Pontos de atenção</p>
            ${input.highlights
              .slice(0, 15)
              .map(
                (h) =>
                  `<p style="margin:0 0 6px;font-size:14px;">• <strong>${escapeHtml(h.blockTitle)}:</strong> ${escapeHtml(h.detail)}</p>`
              )
              .join("")}
          </td></tr>
        </table>`
      : `<p style="margin:0 0 16px;font-size:15px;">Nenhum ponto de atenção destacado.</p>`;

  const html = wrapHtml(
    `
      <p style="margin:0 0 16px;font-size:16px;">O relatório de supervisão foi recebido.</p>
      <p style="margin:0 0 8px;font-size:15px;"><strong>Empreendimento:</strong> ${escapeHtml(input.propertyName)}</p>
      <p style="margin:0 0 8px;font-size:15px;"><strong>Data:</strong> ${escapeHtml(formatDateBR(input.reportDate))}</p>
      <p style="margin:0 0 8px;font-size:15px;"><strong>Turno:</strong> ${escapeHtml(shiftLabel(input.shift))}</p>
      <p style="margin:0 0 8px;font-size:15px;"><strong>Responsável:</strong> ${escapeHtml(input.responsibleName)}</p>
      <p style="margin:0 0 20px;font-size:15px;"><strong>Enviado em:</strong> ${escapeHtml(formatDateTimeBR(input.submittedAt))}</p>
      ${highlightHtml}
      <p style="margin:0;">
        <a href="${escapeHtml(input.portalUrl)}"
           style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">
          Abrir no portal
        </a>
      </p>
    `,
    input.logoUrl
  );

  const textLines = [
    `O relatório de supervisão de ${input.propertyName} foi recebido.`,
    `Turno: ${shiftLabel(input.shift)}`,
    `Responsável: ${input.responsibleName}`,
    `Enviado em: ${formatDateTimeBR(input.submittedAt)}`,
    "",
  ];
  if (input.highlights.length) {
    textLines.push("Pontos de atenção:");
    for (const h of input.highlights.slice(0, 15)) {
      textLines.push(`• ${h.blockTitle}: ${h.detail}`);
    }
    textLines.push("");
  }
  textLines.push(`Abrir no portal: ${input.portalUrl}`, "", "Atenciosamente,", ORG, SITE);

  return { subject, body: html, html };
}

export function buildSupervisionOverdueEmail(input: {
  propertyName: string;
  reportDate: Date | string;
  portalUrl: string;
  logoUrl: string;
  deadlineHour: number;
}): SupervisionHtmlEmail {
  const subject = `Relatório de supervisão não enviado — ${input.propertyName} — ${formatDateBR(input.reportDate)}`;
  const html = wrapHtml(
    `
      <p style="margin:0 0 16px;font-size:16px;">O relatório diário de supervisão não foi preenchido.</p>
      <p style="margin:0 0 8px;font-size:15px;"><strong>Empreendimento:</strong> ${escapeHtml(input.propertyName)}</p>
      <p style="margin:0 0 8px;font-size:15px;"><strong>Data:</strong> ${escapeHtml(formatDateBR(input.reportDate))}</p>
      <p style="margin:0 0 20px;font-size:15px;">Horário limite: ${String(input.deadlineHour).padStart(2, "0")}:00.</p>
      <p style="margin:0;">
        <a href="${escapeHtml(input.portalUrl)}"
           style="display:inline-block;background:${ACCENT};color:#ffffff;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;">
          Abrir supervisão
        </a>
      </p>
    `,
    input.logoUrl
  );
  return { subject, body: html, html };
}
