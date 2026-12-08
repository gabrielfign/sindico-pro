import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  isValidContactEmail,
  normalizeContactEmail,
  normalizeContactRole,
} from "@/lib/propertyContacts";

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

  const contacts = await prisma.propertyContact.findMany({
    where: { propertyId: property.id },
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });

  return NextResponse.json({ property, contacts });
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
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = normalizeContactEmail(body.email);
  const role = normalizeContactRole(body.role);
  const isDefault = Boolean(body.isDefault);

  if (!name) {
    return NextResponse.json(
      { error: "Informe o nome do contato." },
      { status: 400 }
    );
  }
  if (!isValidContactEmail(email)) {
    return NextResponse.json(
      { error: "Informe um e-mail válido." },
      { status: 400 }
    );
  }

  const contact = await prisma.$transaction(async (tx) => {
    if (isDefault) {
      await tx.propertyContact.updateMany({
        where: { propertyId: property.id, isDefault: true },
        data: { isDefault: false },
      });
    }

    const existingCount = await tx.propertyContact.count({
      where: { propertyId: property.id },
    });

    return tx.propertyContact.create({
      data: {
        propertyId: property.id,
        name,
        email,
        role,
        // O primeiro contato vira padrão automaticamente.
        isDefault: isDefault || existingCount === 0,
      },
    });
  });

  return NextResponse.json(contact, { status: 201 });
}
