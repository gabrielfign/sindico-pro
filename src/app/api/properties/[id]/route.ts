import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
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
        take: 10,
        select: {
          id: true,
          title: true,
          status: true,
          score: true,
          date: true,
          user: { select: { name: true } },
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

  return NextResponse.json(property);
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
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
  const { name, address, state, type, area, units, since, description } = body;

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
    },
  });

  return NextResponse.json(property);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  if (auth.user!.currentOrgRole !== "OWNER" && auth.user!.currentOrgRole !== "ADMIN") {
    return NextResponse.json(
      { error: "Apenas admins podem deletar empreendimentos." },
      { status: 403 }
    );
  }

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
