import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { parseDateOnly } from "@/lib/formatDate";

const MAX_TITLE_LENGTH = 120;

import type { Prisma } from "@prisma/client";

const ACTIVITY_INCLUDE: Prisma.ActivityLogInclude = {
  steps: true, // Step não tem createdAt no schema (sem ordenação garantida)
  agendaItems: {
    orderBy: { createdAt: "asc" },
    include: { completedBy: { select: { id: true, name: true } } },
  },
  media: { orderBy: { createdAt: "asc" } },
  user: { select: { id: true, name: true, email: true } },
  updatedBy: { select: { id: true, name: true } },
  property: { select: { id: true, name: true, address: true } },
};

/** Relatório da org da sessão ou null (404 p/ acesso cruzado). */
async function findActivityInOrg(orgId: string | undefined, id: string) {
  if (!orgId) return null;
  return prisma.activityLog.findFirst({
    where: { id, property: { organizationId: orgId } },
    include: { agendaItems: true },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const log = await prisma.activityLog.findFirst({
    where: { id: params.id, property: { organizationId: auth.orgId } },
    include: ACTIVITY_INCLUDE,
  });

  if (!log) {
    return NextResponse.json(
      { error: "Registro não encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json(log);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const existing = await findActivityInOrg(auth.orgId, params.id);
  if (!existing) {
    return NextResponse.json(
      { error: "Registro não encontrado." },
      { status: 404 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const summary =
    typeof body.summary === "string" ? body.summary.trim() : "";
  if (!summary) {
    return NextResponse.json(
      { error: "Resumo é obrigatório." },
      { status: 400 }
    );
  }
  const title = typeof body.title === "string" ? body.title.trim() : "";
  if (title.length > MAX_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `Título com no máximo ${MAX_TITLE_LENGTH} caracteres.` },
      { status: 400 }
    );
  }

  const agendaType =
    typeof body.agendaType === "string" ? body.agendaType : "";
  const incomingAgenda = (
    Array.isArray(body.agendaItems) ? body.agendaItems : []
  ) as {
    id?: string;
    groupName?: string;
    category?: string;
    description?: string;
    dueDate?: string | null;
  }[];
  const incomingIds = new Set(
    incomingAgenda.filter((i) => typeof i.id === "string").map((i) => i.id!)
  );
  const mediaFiles = (
    Array.isArray(body.mediaFiles) ? body.mediaFiles : []
  ) as { url?: string; type?: string; name?: string }[];
  const steps = Array.isArray(body.steps)
    ? (body.steps as { title?: string; description?: string }[])
    : null;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.activityLog.update({
        where: { id: existing.id },
        data: {
          title,
          summary,
          date:
            typeof body.date === "string" && body.date.trim()
              ? parseDateOnly(body.date) ?? existing.date
              : existing.date,
          agendaType,
          meetingType: agendaType === "reuniao"
            ? typeof body.meetingType === "string"
              ? body.meetingType
              : ""
            : "",
          updatedById: auth.user!.id,
        },
      });

      for (const item of incomingAgenda) {
        const due = item.dueDate ? parseDateOnly(item.dueDate) : null;
        if (typeof item.id === "string") {
          const row = existing.agendaItems.find((x) => x.id === item.id);
          if (row && row.activityId === existing.id) {
            await tx.agendaItem.update({
              where: { id: item.id },
              data: {
                groupName: String(item.groupName || ""),
                category: String(item.category || ""),
                description: String(item.description || ""),
                dueDate: due,
              },
            });
          }
        } else {
          await tx.agendaItem.create({
            data: {
              activityId: existing.id,
              groupName: String(item.groupName || ""),
              category: String(item.category || ""),
              description: String(item.description || ""),
              dueDate: due,
            },
          });
        }
      }

      // Itens ausentes no payload são excluídos — exceto os já concluídos,
      // que a origem preserva (histórico de conclusão).
      for (const ex of existing.agendaItems) {
        if (!incomingIds.has(ex.id) && !ex.completedAt) {
          await tx.agendaItem.delete({ where: { id: ex.id } });
        }
      }

      await tx.media.deleteMany({ where: { activityId: existing.id } });
      const validMedia = mediaFiles.filter(
        (m) => typeof m.url === "string" && m.url
      );
      if (validMedia.length > 0) {
        await tx.media.createMany({
          data: validMedia.map((m) => ({
            activityId: existing.id,
            url: String(m.url),
            type: typeof m.type === "string" ? m.type : "image",
            name: typeof m.name === "string" ? m.name : "anexo",
          })),
        });
      }

      if (steps !== null) {
        await tx.step.deleteMany({ where: { activityId: existing.id } });
        const validSteps = steps.filter((s) => s.title || s.description);
        if (validSteps.length > 0) {
          await tx.step.createMany({
            data: validSteps.map((s) => ({
              activityId: existing.id,
              title: String(s.title || ""),
              description: String(s.description || ""),
            })),
          });
        }
      }
    });

    const updated = await prisma.activityLog.findFirst({
      where: { id: existing.id },
      include: ACTIVITY_INCLUDE,
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Erro ao atualizar o registro." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Exclusão destrutiva só OWNER/ADMIN (como na origem).
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const existing = await findActivityInOrg(auth.orgId, params.id);
  if (!existing) {
    return NextResponse.json(
      { error: "Registro não encontrado." },
      { status: 404 }
    );
  }

  try {
    await prisma.$transaction([
      prisma.media.deleteMany({ where: { activityId: existing.id } }),
      prisma.agendaItem.deleteMany({ where: { activityId: existing.id } }),
      prisma.step.deleteMany({ where: { activityId: existing.id } }),
      prisma.activityLog.delete({ where: { id: existing.id } }),
    ]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Erro ao excluir o registro." },
      { status: 400 }
    );
  }
}
