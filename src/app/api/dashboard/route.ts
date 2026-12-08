import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const orgId = auth.orgId;
  if (!orgId) {
    return NextResponse.json({ error: "Sem organização" }, { status: 400 });
  }

  const [
    propertyCount,
    reportCount,
    openDemands,
    favoriteCount,
    recentLogs,
    org,
    memberCount,
  ] = await Promise.all([
    prisma.property.count({ where: { organizationId: orgId } }),
    // Total real de relatórios da org (não o tamanho da lista paginada).
    prisma.activityLog.count({
      where: { property: { organizationId: orgId } },
    }),
    // Demandas abertas = itens de agenda com prazo e sem conclusão.
    prisma.agendaItem.count({
      where: {
        completedAt: null,
        dueDate: { not: null },
        activity: { property: { organizationId: orgId } },
      },
    }),
    prisma.userPropertyFavorite.count({
      where: {
        userId: auth.user!.id,
        property: { organizationId: orgId },
      },
    }),
    prisma.activityLog.findMany({
      where: { property: { organizationId: orgId } },
      orderBy: { date: "desc" },
      take: 8,
      select: {
        id: true,
        propertyId: true,
        title: true,
        status: true,
        date: true,
        property: { select: { name: true } },
        user: { select: { name: true } },
      },
    }),
    prisma.organization.findUnique({
      where: { id: orgId },
      select: { plan: true, trialEndsAt: true, name: true },
    }),
    prisma.orgMember.count({ where: { organizationId: orgId } }),
  ]);

  const activities = recentLogs.map((log) => ({
    id: log.id,
    propertyId: log.propertyId,
    propertyName: log.property.name,
    title: log.title,
    status: log.status,
    date: log.date.toISOString(),
    userName: log.user.name,
  }));

  const trialDaysLeft =
    org?.plan === "trial" && org.trialEndsAt
      ? Math.max(
          0,
          Math.ceil(
            (org.trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
          )
        )
      : null;

  return NextResponse.json({
    orgName: org?.name || "",
    plan: org?.plan || "trial",
    trialDaysLeft,
    propertyCount,
    memberCount,
    reportCount,
    openDemands,
    favoriteCount,
    activities,
  });
}
