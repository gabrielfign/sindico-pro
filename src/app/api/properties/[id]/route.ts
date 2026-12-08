import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await prisma.property.findFirst({
    where: { id: params.id, organizationId: auth.orgId },
    include: {
      logs: {
        orderBy: { date: "desc" },
        // O board de demandas, os gráficos de esforço e os resumos
        // (mensal/pendências) agregam sobre todos os relatórios do imóvel.
        take: 200,
        include: {
          user: { select: { id: true, name: true } },
          updatedBy: { select: { id: true, name: true } },
          agendaItems: {
            orderBy: { createdAt: "asc" },
            include: { completedBy: { select: { id: true, name: true } } },
          },
          media: { orderBy: { createdAt: "asc" } },
        },
      },
      contacts: { orderBy: { name: "asc" } },
      _count: {
        select: {
          logs: true,
          documents: true,
          managementReports: true,
          atas: true,
          supervisionRequests: true,
        },
      },
    },
  });

  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const favorite = await prisma.userPropertyFavorite.findUnique({
    where: {
      userId_propertyId: { userId: auth.user!.id, propertyId: property.id },
    },
    select: { id: true },
  });

  return NextResponse.json({ ...property, highlighted: !!favorite });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Edição de empreendimento é restrita a OWNER/ADMIN (como na origem).
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const existing = await prisma.property.findFirst({
    where: { id: params.id, organizationId: auth.orgId },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const body = await request.json();
  const {
    name,
    address,
    state,
    type,
    area,
    units,
    since,
    description,
    sharePointFolderUrl,
  } = body;

  const property = await prisma.property.update({
    where: { id: params.id },
    data: {
      ...(name !== undefined && { name: name.trim() }),
      ...(address !== undefined && { address: address.trim() }),
      ...(state !== undefined && { state }),
      ...(type !== undefined && { type }),
      ...(area !== undefined && { area }),
      ...(units !== undefined && { units }),
      ...(since !== undefined && { since }),
      ...(description !== undefined && { description }),
      ...(sharePointFolderUrl !== undefined && {
        sharePointFolderUrl:
          typeof sharePointFolderUrl === "string"
            ? sharePointFolderUrl.trim()
            : "",
      }),
    },
  });

  return NextResponse.json(property);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  // Exclusão destrutiva só OWNER/ADMIN (como na origem).
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const existing = await prisma.property.findFirst({
    where: { id: params.id, organizationId: auth.orgId },
  });

  if (!existing) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  await prisma.property.delete({ where: { id: params.id } });
  return NextResponse.json({ ok: true });
}
