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

/** Retorna a lista de IDs de empreendimentos favoritos do usuário logado. */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const favorites = await prisma.userPropertyFavorite.findMany({
    where: {
      userId: auth.user!.id,
      property: { organizationId: auth.orgId },
    },
    select: { propertyId: true },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    propertyIds: favorites.map((f) => f.propertyId),
  });
}

/** Marca o empreendimento como favorito para o usuário logado. Idempotente. */
export async function PUT(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const body = await request.json().catch(() => ({}));
  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId : "";
  if (!propertyId) {
    return NextResponse.json(
      { error: "Informe o empreendimento." },
      { status: 400 }
    );
  }

  const property = await findPropertyInOrg(auth.orgId, propertyId);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  await prisma.userPropertyFavorite.upsert({
    where: {
      userId_propertyId: { userId: auth.user!.id, propertyId },
    },
    create: { userId: auth.user!.id, propertyId },
    update: {},
  });

  return NextResponse.json({ propertyId, highlighted: true });
}

/** Remove o favorito do empreendimento para o usuário logado. Idempotente. */
export async function DELETE(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const body = await request.json().catch(() => ({}));
  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId : "";
  if (!propertyId) {
    return NextResponse.json(
      { error: "Informe o empreendimento." },
      { status: 400 }
    );
  }

  await prisma.userPropertyFavorite.deleteMany({
    where: {
      userId: auth.user!.id,
      propertyId,
      property: { organizationId: auth.orgId },
    },
  });

  return NextResponse.json({ propertyId, highlighted: false });
}
