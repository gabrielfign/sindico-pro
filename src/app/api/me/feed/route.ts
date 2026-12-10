import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  getDemandStatus,
  summarizePending,
  type DemandLike,
} from "@/lib/demand";
import {
  compareDocsByRisk,
  getDocValidityStatus,
  isDocAtRisk,
  normalizeDocKind,
  summarizeDocsValidity,
} from "@/lib/propertyDocuments";

/**
 * Feed da home: atividades recentes e snapshot de pendências
 * dos empreendimentos favoritos do usuário.
 *
 * Se o usuário não tem favoritos, devolvemos a agregação sobre todos
 * os empreendimentos da organização — usado pela home como
 * "modo descoberta" até que existam favoritos.
 * Todo acesso é filtrado por organizationId (multi-tenant).
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const orgId = auth.orgId;
  if (!orgId) {
    return NextResponse.json({ error: "Sem organização" }, { status: 400 });
  }

  const favorites = await prisma.userPropertyFavorite.findMany({
    where: {
      userId: auth.user!.id,
      property: { organizationId: orgId },
    },
    select: { propertyId: true },
  });
  const favoriteIds = favorites.map((f) => f.propertyId);

  const usingFallback = favoriteIds.length === 0;

  const propertyFilter = usingFallback
    ? { organizationId: orgId }
    : { id: { in: favoriteIds } };

  // Atividades recentes (até 12) — base p/ snapshot e timeline.
  const recentActivities = await prisma.activityLog.findMany({
    where: {
      property: usingFallback
        ? { organizationId: orgId }
        : { id: { in: favoriteIds } },
    },
    orderBy: [{ date: "desc" }, { id: "desc" }],
    take: 12,
    include: {
      property: { select: { id: true, name: true, state: true } },
      user: { select: { id: true, name: true } },
    },
  });

  // Agregação de pendências (com prazo) em todos os logs do escopo.
  const allAgendaItems = await prisma.agendaItem.findMany({
    where: { activity: { property: propertyFilter } },
    select: {
      groupName: true,
      category: true,
      description: true,
      dueDate: true,
      completedAt: true,
      completionNote: true,
      activity: {
        select: {
          id: true,
          date: true,
          property: { select: { id: true, name: true, state: true } },
        },
      },
    },
  });

  const demands: DemandLike[] = allAgendaItems.map((it) => ({
    groupName: it.groupName,
    category: it.category,
    description: it.description,
    dueDate: it.dueDate,
    completedAt: it.completedAt,
    completionNote: it.completionNote,
  }));

  const summary = summarizePending(demands);

  // Pulso por empreendimento (para chips nos favoritos).
  const byPropertyMap = new Map<
    string,
    { propertyId: string; overdue: number; dueSoon: number; onTrack: number }
  >();
  for (const it of allAgendaItems) {
    if (it.completedAt || !it.dueDate) continue;
    const status = getDemandStatus({
      dueDate: it.dueDate,
      completedAt: it.completedAt,
    });
    if (
      status !== "OVERDUE" &&
      status !== "DUE_SOON" &&
      status !== "ON_TRACK"
    ) {
      continue;
    }
    const pid = it.activity.property.id;
    const row = byPropertyMap.get(pid) ?? {
      propertyId: pid,
      overdue: 0,
      dueSoon: 0,
      onTrack: 0,
    };
    if (status === "OVERDUE") row.overdue++;
    else if (status === "DUE_SOON") row.dueSoon++;
    else row.onTrack++;
    byPropertyMap.set(pid, row);
  }

  // Top pendências para o "painel quente" (atrasadas + vencendo).
  const hotDemands = allAgendaItems
    .filter((it) => !it.completedAt && it.dueDate)
    .map((it) => ({
      groupName: it.groupName,
      category: it.category,
      description: it.description,
      dueDate: it.dueDate,
      completedAt: it.completedAt,
      property: it.activity.property,
      activityId: it.activity.id,
      status: getDemandStatus({
        dueDate: it.dueDate,
        completedAt: it.completedAt,
      }),
    }))
    .filter((d) => d.status === "OVERDUE" || d.status === "DUE_SOON")
    .sort((a, b) => {
      const order = {
        OVERDUE: 0,
        DUE_SOON: 1,
        ON_TRACK: 2,
        NO_DEADLINE: 3,
        DONE: 4,
      };
      const oa = order[a.status];
      const ob = order[b.status];
      if (oa !== ob) return oa - ob;
      const da = a.dueDate
        ? new Date(a.dueDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      const db = b.dueDate
        ? new Date(b.dueDate).getTime()
        : Number.MAX_SAFE_INTEGER;
      return da - db;
    })
    .slice(0, 8);

  // Vigência de documentos/contratos — só nos favoritos (sem fallback).
  let docsValidity: {
    valid: number;
    dueSoon: number;
    expired: number;
    atRisk: Array<{
      id: string;
      title: string;
      kind: "document" | "contract";
      status: "EXPIRED" | "DUE_SOON";
      validUntil: string;
      property: { id: string; name: string };
    }>;
  } | null = null;

  if (!usingFallback) {
    const propertyDocs = await prisma.propertyDocument.findMany({
      where: { propertyId: { in: favoriteIds } },
      select: {
        id: true,
        title: true,
        kind: true,
        validUntil: true,
        property: { select: { id: true, name: true } },
      },
    });
    const counts = summarizeDocsValidity(propertyDocs);
    const atRisk = propertyDocs
      .map((doc) => {
        const status = getDocValidityStatus(doc.validUntil);
        if (!isDocAtRisk(status) || !doc.validUntil) return null;
        return {
          id: doc.id,
          title: doc.title,
          kind: normalizeDocKind(doc.kind),
          status,
          validUntil: doc.validUntil.toISOString(),
          property: doc.property,
        };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .sort(compareDocsByRisk)
      .slice(0, 6);
    docsValidity = {
      valid: counts.valid,
      dueSoon: counts.dueSoon,
      expired: counts.expired,
      atRisk,
    };
  }

  // Progresso do dia (tela Hoje): demandas com prazo no escopo —
  // concluídas nos últimos 30 dias (mesma janela do board) vs. abertas,
  // e quantas foram concluídas hoje (pedrinhas). Tudo dado real.
  const now = new Date();
  const todayStart = new Date(now);
  todayStart.setHours(0, 0, 0, 0);
  const doneWindowStart =
    todayStart.getTime() - 30 * 24 * 60 * 60 * 1000;
  let done30 = 0;
  let doneToday = 0;
  for (const it of allAgendaItems) {
    if (!it.dueDate || !it.completedAt) continue;
    const completed = new Date(it.completedAt).getTime();
    if (completed >= doneWindowStart) done30++;
    if (completed >= todayStart.getTime()) doneToday++;
  }
  const pendingTotal = summary.total;
  const dayProgress = {
    done: done30,
    pending: pendingTotal,
    percent:
      done30 + pendingTotal > 0
        ? Math.round((done30 / (done30 + pendingTotal)) * 100)
        : 0,
    doneToday,
  };

  return NextResponse.json({
    usingFallback,
    favoriteCount: favoriteIds.length,
    pending: summary,
    dayProgress,
    docsValidity,
    byProperty: Array.from(byPropertyMap.values()),
    hotDemands,
    recentActivities: recentActivities.map((a) => ({
      id: a.id,
      date: a.date,
      title: a.title,
      summary: a.summary,
      status: a.status,
      score: a.score,
      agendaType: a.agendaType,
      property: a.property,
      user: a.user,
    })),
  });
}
