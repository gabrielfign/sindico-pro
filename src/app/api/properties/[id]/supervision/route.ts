import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/apiAuth";
import { isValidContactEmail, normalizeContactEmail } from "@/lib/propertyContacts";
import { getAppBaseUrl } from "@/lib/reportShare";
import { buildMailtoUrl } from "@/lib/reportEmail";
import { sendEmail } from "@/lib/email";
import {
  collectAttentionHighlightsV2,
  extractPreviousMeters,
  hourInSaoPaulo,
  isPayloadV2,
  parsePayloadV2,
  reportDateKey,
  resolvePublicLinkStatus,
  todayReportDate,
} from "@/lib/supervision";
import { getOrCreateSupervisionTemplate } from "@/lib/supervisionConfig";
import { parseTemplate } from "@/lib/supervisionTemplate";
import {
  generateSupervisionToken,
  supervisionExpiresAt,
} from "@/lib/supervisionToken";
import { buildSupervisionRequestEmail } from "@/lib/supervisionEmail";
import { notifyIfSupervisionOverdue } from "@/lib/supervisionOverdue";

export const dynamic = "force-dynamic";

function safeJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function serializeRequest(row: {
  id: string;
  token: string;
  recipientEmail: string;
  recipientName?: string;
  reportDate: Date;
  expiresAt: Date;
  submittedAt: Date | null;
  createdAt: Date;
  createdBy: { id: string; name: string; email: string };
  report: { id: string } | null;
}) {
  const status = resolvePublicLinkStatus({
    exists: true,
    expiresAt: row.expiresAt,
    submittedAt: row.submittedAt,
  });
  return {
    id: row.id,
    token: row.token,
    recipientEmail: row.recipientEmail,
    recipientName: row.recipientName || "",
    reportDate: row.reportDate.toISOString(),
    dateKey: reportDateKey(row.reportDate),
    expiresAt: row.expiresAt.toISOString(),
    submittedAt: row.submittedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    createdBy: row.createdBy,
    reportId: row.report?.id ?? null,
    linkStatus: status,
  };
}

async function loadProperty(request: NextRequest, propertyId: string) {
  const auth = await requireAuth(request);
  if (!auth.ok) return { auth, property: null };
  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: auth.orgId },
    select: { id: true, name: true, type: true },
  });
  return { auth, property };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { auth, property } = await loadProperty(request, params.id);
  if (!auth.ok) return auth.response!;
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }
  const propertyId = property.id;

  const template = await getOrCreateSupervisionTemplate(propertyId);

  const [requests, reports, contacts] = await Promise.all([
    prisma.supervisionRequest.findMany({
      where: { propertyId },
      include: {
        createdBy: { select: { id: true, name: true, email: true } },
        report: { select: { id: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 90,
    }),
    prisma.supervisionReport.findMany({
      where: { propertyId },
      include: {
        request: {
          select: {
            recipientEmail: true,
            createdBy: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: [{ reportDate: "desc" }, { createdAt: "desc" }],
      take: 90,
    }),
    prisma.propertyContact.findMany({
      where: { propertyId },
      orderBy: [{ isDefault: "desc" }, { name: "asc" }],
    }),
  ]);

  const mappedReports = reports.map((r) => {
    const tpl = r.templateJson
      ? parseTemplate(safeJson(r.templateJson))
      : template;
    const rawPayload = safeJson(r.payload);
    const legacy = !isPayloadV2(rawPayload);
    const payload = parsePayloadV2(rawPayload);
    const highlights = legacy
      ? []
      : collectAttentionHighlightsV2(tpl, payload);
    return {
      id: r.id,
      requestId: r.requestId,
      reportDate: r.reportDate.toISOString(),
      dateKey: reportDateKey(r.reportDate),
      shift: r.shift,
      responsibleName: r.responsibleName,
      responsibleRole: r.responsibleRole,
      responsibleTime: r.responsibleTime,
      createdAt: r.createdAt.toISOString(),
      recipientEmail: r.request.recipientEmail,
      dispatchedBy: r.request.createdBy,
      attentionCount: highlights.length,
      highlights,
      payload,
      template: tpl,
      legacy,
    };
  });

  const attentionMap = new Map<string, number>();
  const meterHistory: Record<
    string,
    { name: string; points: { date: string; value: number }[] }
  > = {};
  for (const r of mappedReports) {
    for (const h of r.highlights) {
      const key = `${h.blockTitle}::${h.detail.split(":")[0]}`;
      attentionMap.set(key, (attentionMap.get(key) || 0) + 1);
    }
    const meters = extractPreviousMeters(r.template, r.payload, r.reportDate);
    for (const m of meters) {
      if (!meterHistory[m.itemId]) {
        meterHistory[m.itemId] = { name: m.name, points: [] };
      }
      meterHistory[m.itemId].points.push({ date: r.dateKey, value: m.reading });
    }
  }

  const recurring = Array.from(attentionMap.entries())
    .filter(([, n]) => n >= 2)
    .map(([key, count]) => {
      const [blockTitle, item] = key.split("::");
      return { blockTitle, item, count };
    })
    .sort((a, b) => b.count - a.count)
    .slice(0, 12);

  const todayKey = reportDateKey(todayReportDate());
  const todayReports = mappedReports.filter((r) => r.dateKey === todayKey);
  const todayReqs = requests
    .map(serializeRequest)
    .filter((r) => r.dateKey === todayKey);
  const pending = todayReqs.find((r) => r.linkStatus === "fill");
  const expired = todayReqs.find((r) => r.linkStatus === "expired" && !r.reportId);
  const dayStatus = todayReports.length
    ? { kind: "sent" as const }
    : pending
      ? { kind: "pending" as const, request: pending }
      : expired
        ? { kind: "expired" as const, request: expired }
        : { kind: "none" as const };

  const origin = request.headers.get("origin") || request.nextUrl.origin;
  const base = getAppBaseUrl(origin);
  try {
    await notifyIfSupervisionOverdue({
      propertyId,
      propertyName: property.name,
      portalUrl: `${base}/empreendimentos/${propertyId}/supervisao`,
      logoUrl: `${base}/favicon.svg`,
    });
  } catch {
    /* o painel não deve falhar se o aviso atrasar */
  }

  return NextResponse.json({
    property,
    template,
    contacts,
    requests: requests.map(serializeRequest),
    reports: mappedReports,
    dayStatus,
    todayKey,
    currentHour: hourInSaoPaulo(),
    dashboard: {
      recurring,
      meters: Object.entries(meterHistory).map(([itemId, row]) => ({
        itemId,
        name: row.name,
        points: row.points.slice(0, 14).reverse(),
      })),
    },
    formBaseUrl: `${base}/s`,
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { auth, property } = await loadProperty(request, params.id);
  if (!auth.ok) return auth.response!;
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }
  const propertyId = property.id;

  const body = await request.json().catch(() => ({}));
  const recipientEmail = normalizeContactEmail(body.recipientEmail);
  const recipientName =
    typeof body.recipientName === "string" ? body.recipientName.trim() : "";
  if (!isValidContactEmail(recipientEmail)) {
    return NextResponse.json(
      { error: "Informe um e-mail válido do supervisor." },
      { status: 400 }
    );
  }

  const sender = await prisma.user.findUnique({
    where: { id: auth.user!.id },
    select: { id: true, name: true, email: true },
  });
  if (!sender) {
    return NextResponse.json({ error: "Usuário não encontrado." }, { status: 401 });
  }

  const now = new Date();
  const reportDate = todayReportDate(now);
  const token = generateSupervisionToken();
  const expiresAt = supervisionExpiresAt(now);

  const created = await prisma.supervisionRequest.create({
    data: {
      token,
      propertyId,
      createdByUserId: sender.id,
      recipientEmail,
      recipientName,
      reportDate,
      expiresAt,
    },
    include: {
      createdBy: { select: { id: true, name: true, email: true } },
      report: { select: { id: true } },
    },
  });

  const origin = request.headers.get("origin") || request.nextUrl.origin;
  const base = getAppBaseUrl(origin);
  const formUrl = `${base}/s/${encodeURIComponent(token)}`;
  const email = buildSupervisionRequestEmail({
    propertyName: property.name,
    reportDate,
    formUrl,
    logoUrl: `${base}/favicon.svg`,
    recipientName,
    expiresAt,
  });

  // Envio via Resend (D2); remetente fixo, Reply-To = quem disparou.
  // Em modo de teste o Resend só entrega para o e-mail da conta — nesse
  // caso `sent` é false e a UI oferece o link + mailto manual.
  const sent = await sendEmail({
    to: recipientEmail,
    subject: email.subject,
    html: email.html,
    text: email.body,
    replyTo: sender.email,
  });

  return NextResponse.json(
    {
      request: serializeRequest(created),
      formUrl,
      mail: {
        ok: sent,
        status: sent ? "ok" : "unavailable",
        message: sent
          ? undefined
          : "E-mail não entregue (Resend em modo de teste só entrega para o e-mail da conta). Use o link abaixo.",
        mailto: buildMailtoUrl({
          to: [recipientEmail],
          subject: email.subject,
          body: `Preencher relatório: ${formUrl}`,
        }),
      },
    },
    { status: 201 }
  );
}
