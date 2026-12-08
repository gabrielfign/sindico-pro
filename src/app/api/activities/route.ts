import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { parseDateOnly } from "@/lib/formatDate";

const MAX_TITLE_LENGTH = 120;

type AgendaItemInput = {
  groupName?: string;
  category?: string;
  description?: string;
  dueDate?: string | null;
};

type MediaInput = {
  url?: string;
  type?: string;
  name?: string;
};

type StepInput = {
  title?: string;
  description?: string;
};

function parseNested<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : [];
}

/**
 * POST /api/activities — cria um relatório de visita.
 *
 * Como na origem: criação fixa `status GOOD / score 100` (o fluxo de
 * entrada não pede status/score). `userId`/`updatedById` sempre vêm da
 * sessão — nunca do body. Título com no máximo 120 caracteres.
 * Datas aceitas em DD/MM/AAAA ou ISO (America/Sao_Paulo, via parseDateOnly).
 */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId : "";
  const summary =
    typeof body.summary === "string" ? body.summary.trim() : "";
  const title = typeof body.title === "string" ? body.title.trim() : "";

  if (!propertyId || !summary) {
    return NextResponse.json(
      { error: "Campos obrigatórios faltando." },
      { status: 400 }
    );
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return NextResponse.json(
      { error: `Título com no máximo ${MAX_TITLE_LENGTH} caracteres.` },
      { status: 400 }
    );
  }

  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: auth.orgId },
    select: { id: true },
  });
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const date =
    typeof body.date === "string" && body.date.trim()
      ? parseDateOnly(body.date) ?? new Date()
      : new Date();

  const agendaItems = parseNested<AgendaItemInput>(body.agendaItems);
  const mediaFiles = parseNested<MediaInput>(body.mediaFiles);
  const steps = parseNested<StepInput>(body.steps);

  const activityLog = await prisma.activityLog.create({
    data: {
      propertyId: property.id,
      userId: auth.user!.id,
      updatedById: auth.user!.id,
      date,
      title,
      summary,
      status: "GOOD",
      score: 100,
      needsAttention: false,
      isCritical: false,
      agendaType:
        typeof body.agendaType === "string" ? body.agendaType : "",
      meetingType:
        typeof body.meetingType === "string" ? body.meetingType : "",
      steps: {
        create: steps
          .filter((s) => s.title || s.description)
          .map((s) => ({
            title: String(s.title || ""),
            description: String(s.description || ""),
          })),
      },
      agendaItems: {
        create: agendaItems.map((item) => ({
          groupName: String(item.groupName || ""),
          category: String(item.category || ""),
          description: String(item.description || ""),
          dueDate: item.dueDate ? parseDateOnly(item.dueDate) : null,
        })),
      },
      media: {
        create: mediaFiles
          .filter((m) => typeof m.url === "string" && m.url)
          .map((m) => ({
            url: String(m.url),
            type: typeof m.type === "string" ? m.type : "image",
            name: typeof m.name === "string" ? m.name : "anexo",
          })),
      },
    },
    include: {
      steps: true,
      agendaItems: true,
      media: true,
      user: { select: { id: true, name: true } },
      updatedBy: { select: { id: true, name: true } },
      property: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(activityLog, { status: 201 });
}
