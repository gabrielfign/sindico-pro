import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { parseDateOnly } from "@/lib/formatDate";

function parseMedia(body: Record<string, unknown>): {
  url: string;
  type: string;
  name: string;
}[] {
  const media = body.media;
  if (!Array.isArray(media)) return [];
  return (media as { url?: string; type?: string; name?: string }[])
    .filter((m) => m && typeof m.url === "string" && m.url)
    .map((m) => ({
      url: String(m.url),
      type: typeof m.type === "string" ? m.type : "image",
      name: typeof m.name === "string" ? m.name : "anexo",
    }));
}

/** Demanda da org da sessão ou null (404 p/ acesso cruzado). */
async function findItemInOrg(orgId: string | undefined, id: string) {
  if (!orgId) return null;
  return prisma.agendaItem.findFirst({
    where: { id, activity: { property: { organizationId: orgId } } },
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const body = (await request.json().catch(() => ({}))) as Record<
    string,
    unknown
  >;
  const note = typeof body.note === "string" ? body.note.trim() : "";
  const media = parseMedia(body);
  const mode = body.mode === "reschedule" ? "reschedule" : "complete";

  // Reagendar: novo prazo, demanda continua aberta.
  if (mode === "reschedule") {
    const rawDue =
      typeof body.newDueDate === "string" ? body.newDueDate.trim() : "";
    const parsed = parseDateOnly(rawDue);
    if (!parsed) {
      return NextResponse.json(
        { error: "Informe um novo prazo válido." },
        { status: 400 }
      );
    }

    const existing = await findItemInOrg(auth.orgId, params.id);
    if (!existing) {
      return NextResponse.json(
        { error: "Demanda não encontrada." },
        { status: 404 }
      );
    }
    if (existing.completedAt) {
      return NextResponse.json(
        { error: "Reabra a demanda antes de reagendar." },
        { status: 400 }
      );
    }

    const stamp = parsed.toLocaleDateString("pt-BR");
    let description = existing.description || "";
    if (note) {
      const line = `— Reagendado para ${stamp}: ${note}`;
      description = description ? `${description}\n${line}` : line;
    }

    try {
      const updated = await prisma.agendaItem.update({
        where: { id: existing.id },
        data: { dueDate: parsed, description },
        include: {
          completedBy: { select: { id: true, name: true } },
        },
      });
      return NextResponse.json(updated);
    } catch {
      return NextResponse.json(
        { error: "Não foi possível reagendar a demanda." },
        { status: 400 }
      );
    }
  }

  // Concluir: exige quem/quando (quem = usuário da sessão, quando = agora).
  const existing = await findItemInOrg(auth.orgId, params.id);
  if (!existing) {
    return NextResponse.json(
      { error: "Demanda não encontrada." },
      { status: 404 }
    );
  }

  try {
    const updated = await prisma.agendaItem.update({
      where: { id: existing.id },
      data: {
        completedAt: new Date(),
        completedById: auth.user!.id,
        completionNote: note || null,
        completionMedia: media.length > 0 ? JSON.stringify(media) : null,
      },
      include: {
        completedBy: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Não foi possível concluir a demanda." },
      { status: 400 }
    );
  }
}

/** Reabrir: limpa conclusão (quem/quando/nota/evidências). */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const existing = await findItemInOrg(auth.orgId, params.id);
  if (!existing) {
    return NextResponse.json(
      { error: "Demanda não encontrada." },
      { status: 404 }
    );
  }

  try {
    const updated = await prisma.agendaItem.update({
      where: { id: existing.id },
      data: {
        completedAt: null,
        completedById: null,
        completionNote: null,
        completionMedia: null,
      },
      include: {
        completedBy: { select: { id: true, name: true } },
      },
    });
    return NextResponse.json(updated);
  } catch {
    return NextResponse.json(
      { error: "Não foi possível reabrir a demanda." },
      { status: 400 }
    );
  }
}
