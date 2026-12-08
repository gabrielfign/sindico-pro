import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  getDemandStatus,
  sortByUrgency,
  summarizePending,
  type DemandStatus,
} from "@/lib/demand";

const STATUS_PARAM: Record<string, DemandStatus> = {
  overdue: "OVERDUE",
  duesoon: "DUE_SOON",
  ontrack: "ON_TRACK",
};

/**
 * GET /api/me/demands — lista global de demandas abertas.
 *
 * Mesmo escopo do feed da home (origem): favoritos do usuário; se vazio,
 * portfólio inteiro da organização. Tudo filtrado por organizationId.
 *
 * Query: ?status=overdue|dueSoon|onTrack (opcional — sem filtro = todas
 * abertas com prazo). Aceita também OVERDUE / DUE_SOON / ON_TRACK.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const orgId = auth.orgId;
  if (!orgId) {
    return NextResponse.json({ error: "Sem organização" }, { status: 400 });
  }

  const statusParam = (request.nextUrl.searchParams.get("status") || "")
    .trim()
    .toLowerCase()
    .replace(/_/g, "");
  const statusFilter = statusParam ? STATUS_PARAM[statusParam] : null;
  if (statusParam && !statusFilter) {
    return NextResponse.json(
      { error: "status inválido. Use overdue, dueSoon ou onTrack." },
      { status: 400 }
    );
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

  const allAgendaItems = await prisma.agendaItem.findMany({
    where: { activity: { property: propertyFilter } },
    select: {
      id: true,
      groupName: true,
      category: true,
      description: true,
      dueDate: true,
      completedAt: true,
      activity: {
        select: {
          id: true,
          property: { select: { id: true, name: true, state: true } },
        },
      },
    },
  });

  const openWithDue = allAgendaItems.filter(
    (it) => !it.completedAt && it.dueDate
  );

  const mapped = openWithDue.map((it) => {
    const status = getDemandStatus({
      dueDate: it.dueDate,
      completedAt: it.completedAt,
    });
    return {
      id: it.id,
      category: it.category,
      groupName: it.groupName,
      description: it.description,
      dueDate: it.dueDate,
      status,
      property: it.activity.property,
      activityId: it.activity.id,
    };
  });

  const filtered = statusFilter
    ? mapped.filter((d) => d.status === statusFilter)
    : mapped;

  const sorted = sortByUrgency(filtered);
  const summary = summarizePending(mapped);

  return NextResponse.json({
    usingFallback,
    favoriteCount: favoriteIds.length,
    status: statusFilter,
    pending: summary,
    demands: sorted,
  });
}
