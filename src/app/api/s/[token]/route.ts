import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/reportShare";
import { sendEmail } from "@/lib/email";
import {
  collectAttentionHighlightsV2,
  emptyPayloadV2,
  isSupervisionRole,
  isSupervisionShift,
  parseDraftBundle,
  parsePayloadV2,
  resolvePublicLinkStatus,
  seedCarriedIssues,
  validateSupervisionV2,
} from "@/lib/supervision";
import { getOrCreateSupervisionTemplate } from "@/lib/supervisionConfig";
import { loadPreviousSupervisionContext } from "@/lib/supervisionContext";
import { parseTemplate } from "@/lib/supervisionTemplate";
import { buildSupervisionReceivedEmail } from "@/lib/supervisionEmail";

export const dynamic = "force-dynamic";

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function loadRequest(token: string) {
  const clean = decodeURIComponent(token || "").trim();
  if (!clean || clean.length < 20) return null;
  return prisma.supervisionRequest.findUnique({
    where: { token: clean },
    include: {
      property: { select: { id: true, name: true, address: true } },
      createdBy: { select: { id: true, name: true, email: true } },
      report: true,
    },
  });
}

export async function GET(
  _request: NextRequest,
  { params }: { params: { token: string } }
) {
  const row = await loadRequest(params.token);
  if (!row) {
    return NextResponse.json({ status: "not_found" }, { status: 404 });
  }

  const status = resolvePublicLinkStatus({
    exists: true,
    expiresAt: row.expiresAt,
    submittedAt: row.submittedAt,
  });

  const liveTemplate = await getOrCreateSupervisionTemplate(row.propertyId);
  const template = row.report?.templateJson
    ? parseTemplate(safeJson(row.report.templateJson))
    : liveTemplate;

  const draftBundle = row.draftJson ? parseDraftBundle(safeJson(row.draftJson)) : null;
  const prev =
    status === "fill"
      ? await loadPreviousSupervisionContext(row.propertyId, template)
      : { previousMeters: [], carriedIssues: [] };

  const payload = row.report
    ? parsePayloadV2(safeJson(row.report.payload))
    : seedCarriedIssues(
        draftBundle?.payload || emptyPayloadV2(),
        template,
        prev.carriedIssues
      );

  return NextResponse.json({
    status,
    expiresAt: row.expiresAt.toISOString(),
    reportDate: row.reportDate.toISOString(),
    property: row.property,
    recipientEmail: row.recipientEmail,
    recipientName: row.recipientName || "",
    template,
    previousMeters: prev.previousMeters,
    carriedIssues: prev.carriedIssues,
    draft:
      status === "fill"
        ? {
            payload,
            header: draftBundle?.header || {
              shift: "",
              responsibleName: row.recipientName || "",
              responsibleRole: "",
            },
          }
        : null,
    report: row.report
      ? {
          id: row.report.id,
          shift: row.report.shift,
          responsibleName: row.report.responsibleName,
          responsibleRole: row.report.responsibleRole,
          responsibleTime: row.report.responsibleTime,
          payload,
          template,
          createdAt: row.report.createdAt.toISOString(),
        }
      : null,
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  const row = await loadRequest(params.token);
  if (!row) {
    return NextResponse.json({ error: "Link não encontrado." }, { status: 404 });
  }

  const status = resolvePublicLinkStatus({
    exists: true,
    expiresAt: row.expiresAt,
    submittedAt: row.submittedAt,
  });

  if (status === "expired") {
    return NextResponse.json(
      { error: "Este link expirou. Peça um novo link ao responsável pelo empreendimento." },
      { status: 410 }
    );
  }
  if (status !== "fill") {
    return NextResponse.json(
      { error: "Este relatório já foi enviado." },
      { status: 409 }
    );
  }

  const template = await getOrCreateSupervisionTemplate(row.propertyId);
  const prev = await loadPreviousSupervisionContext(row.propertyId, template);
  const body = await request.json().catch(() => ({}));
  const payload = parsePayloadV2(body.payload);
  const shift = body.shift;
  const responsibleName =
    typeof body.responsibleName === "string" ? body.responsibleName : "";
  const responsibleRole =
    typeof body.responsibleRole === "string" ? body.responsibleRole.trim() : "";

  const errors = validateSupervisionV2({
    shift,
    responsibleName,
    responsibleRole,
    template,
    payload,
    previousMeters: prev.previousMeters,
  });
  if (errors.length > 0 || !isSupervisionShift(shift) || !isSupervisionRole(responsibleRole)) {
    return NextResponse.json(
      { error: errors[0]?.message || "Preencha os campos obrigatórios.", errors },
      { status: 400 }
    );
  }

  const now = new Date();
  const timeLabel = new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    hour: "2-digit",
    minute: "2-digit",
  }).format(now);

  const created = await prisma.$transaction(async (tx) => {
    const report = await tx.supervisionReport.create({
      data: {
        requestId: row.id,
        propertyId: row.propertyId,
        reportDate: row.reportDate,
        shift,
        responsibleName: responsibleName.trim(),
        responsibleRole,
        responsibleTime: timeLabel,
        payload: JSON.stringify(payload),
        templateJson: JSON.stringify(template),
      },
    });
    await tx.supervisionRequest.update({
      where: { id: row.id },
      data: { submittedAt: now, draftJson: "" },
    });
    return report;
  });

  const origin = request.headers.get("origin") || request.nextUrl.origin;
  const base = getAppBaseUrl(origin);
  const portalUrl = `${base}/empreendimentos/${row.propertyId}/supervisao?report=${created.id}`;
  const highlights = collectAttentionHighlightsV2(
    template,
    payload,
    prev.previousMeters
  );
  const email = buildSupervisionReceivedEmail({
    propertyName: row.property.name,
    reportDate: row.reportDate,
    shift,
    responsibleName: responsibleName.trim(),
    highlights,
    portalUrl,
    logoUrl: `${base}/favicon.svg`,
    submittedAt: now,
  });

  // Confirmação de recebimento via Resend (D2) para quem disparou o link;
  // Reply-To = o supervisor que preencheu (e-mail da solicitação).
  const sent = await sendEmail({
    to: row.createdBy.email,
    subject: email.subject,
    html: email.html,
    text: email.body,
    replyTo: row.recipientEmail,
  });

  return NextResponse.json({
    ok: true,
    reportId: created.id,
    mail: { ok: sent, status: sent ? "ok" : "unavailable" },
  });
}
