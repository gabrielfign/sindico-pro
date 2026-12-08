import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

/** Empreendimento da org da sessão ou null (404 p/ acesso cruzado). */
async function findPropertyInOrg(orgId: string | undefined, id: string) {
  if (!orgId) return null;
  return prisma.property.findFirst({
    where: { id, organizationId: orgId },
    select: { id: true },
  });
}

/** Marca o empreendimento como favorito para o usuário logado. Idempotente. */
export async function PUT(
  request: NextRequest,
  { params }: { params: { propertyId: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.propertyId);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  await prisma.userPropertyFavorite.upsert({
    where: {
      userId_propertyId: { userId: auth.user!.id, propertyId: property.id },
    },
    create: { userId: auth.user!.id, propertyId: property.id },
    update: {},
  });

  return NextResponse.json({ propertyId: property.id, highlighted: true });
}

/** Remove o favorito do empreendimento para o usuário logado. Idempotente. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { propertyId: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  await prisma.userPropertyFavorite.deleteMany({
    where: {
      userId: auth.user!.id,
      propertyId: params.propertyId,
      property: { organizationId: auth.orgId },
    },
  });

  return NextResponse.json({
    propertyId: params.propertyId,
    highlighted: false,
  });
}
