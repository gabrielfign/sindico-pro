import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAppBaseUrl } from "@/lib/reportShare";
import { hourInSaoPaulo } from "@/lib/supervision";
import { notifyIfSupervisionOverdue } from "@/lib/supervisionOverdue";

export const dynamic = "force-dynamic";

/**
 * POST /api/cron/supervision-overdue — aviso de atraso da supervisão
 * (Bloco 6). Sem agendador no repositório da origem; no destino o
 * agendador é o Vercel Cron (`vercel.json`, a cada 30 min).
 *
 * Autorização (qualquer uma basta):
 * - header `x-cron-secret` === `SUPERVISION_CRON_SECRET` (ou `CRON_SECRET`
 *   como fallback — mesmo nome usado na origem), para chamadas manuais;
 * - header `Authorization: Bearer <CRON_SECRET>` — o que o Vercel Cron
 *   envia automaticamente (segredo gerado pela Vercel, env `CRON_SECRET`).
 * Sem segredo configurado, o endpoint recusa tudo (401).
 */
export async function POST(request: NextRequest) {
  const configured =
    process.env.SUPERVISION_CRON_SECRET || process.env.CRON_SECRET || "";
  const header = request.headers.get("x-cron-secret") || "";
  const bearer = (request.headers.get("authorization") || "").replace(
    /^Bearer\s+/i,
    ""
  );
  const authorized =
    configured !== "" && (header === configured || bearer === configured);
  if (!authorized) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const hour = hourInSaoPaulo();
  const origin = request.headers.get("origin") || request.nextUrl.origin;
  const base = getAppBaseUrl(origin);

  const configs = await prisma.supervisionConfig.findMany({
    include: { property: { select: { id: true, name: true } } },
  });

  let notified = 0;
  for (const cfg of configs) {
    try {
      const ok = await notifyIfSupervisionOverdue({
        propertyId: cfg.propertyId,
        propertyName: cfg.property.name,
        portalUrl: `${base}/empreendimentos/${cfg.propertyId}/supervisao`,
        logoUrl: `${base}/favicon.svg`,
      });
      if (ok) notified += 1;
    } catch (err) {
      console.error(
        "[cron supervision-overdue] Falha no imóvel",
        cfg.propertyId,
        err
      );
    }
  }

  return NextResponse.json({ ok: true, notified, hour });
}
