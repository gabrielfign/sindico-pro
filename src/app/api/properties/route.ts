import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const properties = await prisma.property.findMany({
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
  });

  return NextResponse.json(properties);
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
  const { name, address, state, type, area, units, since, description } = body;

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
    },
  });

  return NextResponse.json(property, { status: 201 });
}
