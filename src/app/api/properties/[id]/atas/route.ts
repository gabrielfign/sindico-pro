import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { normalizeAtaMeetingType } from "@/lib/propertyAtas";
import { parseDateOnly } from "@/lib/formatDate";

/** Empreendimento da org da sessão ou null (404 p/ acesso cruzado). */
async function findPropertyInOrg(orgId: string | undefined, id: string) {
  if (!orgId) return null;
  return prisma.property.findFirst({
    where: { id, organizationId: orgId },
    select: { id: true, name: true },
  });
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.id);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const atas = await prisma.propertyAta.findMany({
    where: { propertyId: property.id },
    include: {
      uploadedBy: { select: { id: true, name: true } },
    },
    // Mesma ordenação da origem: reunião mais recente primeiro.
    orderBy: [{ meetingDate: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ property, atas });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.id);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  // Tipo desconhecido → "Outra" (regra da origem, lib/propertyAtas.ts).
  const meetingType = normalizeAtaMeetingType(body.meetingType);
  const meetingDateRaw =
    typeof body.meetingDate === "string" ? body.meetingDate.trim() : "";
  const fileUrl = typeof body.fileUrl === "string" ? body.fileUrl.trim() : "";
  const fileName =
    typeof body.fileName === "string" ? body.fileName.trim() : "";
  const fileType =
    typeof body.fileType === "string" ? body.fileType.trim() : "document";

  if (!title) {
    return NextResponse.json(
      { error: "Informe o título da ata." },
      { status: 400 }
    );
  }
  if (!meetingDateRaw) {
    return NextResponse.json(
      { error: "Informe a data da reunião." },
      { status: 400 }
    );
  }
  // Arquivo OBRIGATÓRIO, como na origem.
  if (!fileUrl || !fileName) {
    return NextResponse.json(
      { error: "Envie o arquivo da ata." },
      { status: 400 }
    );
  }

  const meetingDate = parseDateOnly(meetingDateRaw);
  if (!meetingDate) {
    return NextResponse.json(
      { error: "Data da reunião inválida." },
      { status: 400 }
    );
  }

  const ata = await prisma.propertyAta.create({
    data: {
      propertyId: property.id,
      title,
      meetingType,
      meetingDate,
      notes,
      fileUrl,
      fileName,
      fileType: fileType || "document",
      uploadedById: auth.user!.id,
    },
    include: {
      uploadedBy: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(ata, { status: 201 });
}
