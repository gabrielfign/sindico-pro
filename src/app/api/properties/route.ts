import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const [properties, favorites] = await Promise.all([
    prisma.property.findMany({
      where: { organizationId: auth.orgId },
      orderBy: { name: "asc" },
      include: {
        _count: {
          select: {
            logs: true,
            documents: true,
            managementReports: true,
          },
        },
      },
    }),
    prisma.userPropertyFavorite.findMany({
      where: { userId: auth.user!.id },
      select: { propertyId: true },
    }),
  ]);

  const highlightedSet = new Set(favorites.map((f) => f.propertyId));

  return NextResponse.json(
    properties.map((p) => ({
      ...p,
      highlighted: highlightedSet.has(p.id),
    }))
  );
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  if (!auth.orgId) {
    return NextResponse.json(
      { error: "Organização não encontrada." },
      { status: 400 }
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

  if (!name?.trim() || !address?.trim()) {
    return NextResponse.json(
      { error: "Nome e endereço são obrigatórios." },
      { status: 400 }
    );
  }

  const property = await prisma.property.create({
    data: {
      organizationId: auth.orgId,
      name: name.trim(),
      address: address.trim(),
      state: state || "RJ",
      type: type || "Comercial",
      area: area || "",
      units: units || "",
      since: since || "",
      description: description || "",
      sharePointFolderUrl:
        typeof sharePointFolderUrl === "string"
          ? sharePointFolderUrl.trim()
          : "",
    },
  });

  return NextResponse.json(property, { status: 201 });
}
