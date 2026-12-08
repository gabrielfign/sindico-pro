import { NextRequest, NextResponse } from "next/server";
import { requireAdmin, requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  isValidContactEmail,
  normalizeContactEmail,
  normalizeContactRole,
} from "@/lib/propertyContacts";

async function findContact(
  orgId: string | undefined,
  propertyId: string,
  contactId: string
) {
  if (!orgId) return null;
  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: orgId },
    select: { id: true },
  });
  if (!property) return null;
  return prisma.propertyContact.findFirst({
    where: { id: contactId, propertyId: property.id },
  });
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string; contactId: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const existing = await findContact(auth.orgId, params.id, params.contactId);
  if (!existing) {
    return NextResponse.json(
      { error: "Contato não encontrado." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const data: {
    name?: string;
    email?: string;
    role?: string;
    isDefault?: boolean;
  } = {};

  if (typeof body.name === "string") {
    const name = body.name.trim();
    if (!name) {
      return NextResponse.json(
        { error: "Informe o nome do contato." },
        { status: 400 }
      );
    }
    data.name = name;
  }

  if (typeof body.email === "string") {
    const email = normalizeContactEmail(body.email);
    if (!isValidContactEmail(email)) {
      return NextResponse.json(
        { error: "Informe um e-mail válido." },
        { status: 400 }
      );
    }
    data.email = email;
  }

  if (body.role !== undefined) {
    data.role = normalizeContactRole(body.role);
  }

  if (typeof body.isDefault === "boolean") {
    data.isDefault = body.isDefault;
  }

  const contact = await prisma.$transaction(async (tx) => {
    if (data.isDefault === true) {
      await tx.propertyContact.updateMany({
        where: {
          propertyId: params.id,
          isDefault: true,
          NOT: { id: params.contactId },
        },
        data: { isDefault: false },
      });
    }

    return tx.propertyContact.update({
      where: { id: params.contactId },
      data,
    });
  });

  return NextResponse.json(contact);
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; contactId: string } }
) {
  // Exclusão de contato só OWNER/ADMIN (como na origem).
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const existing = await findContact(auth.orgId, params.id, params.contactId);
  if (!existing) {
    return NextResponse.json(
      { error: "Contato não encontrado." },
      { status: 404 }
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.propertyContact.delete({ where: { id: params.contactId } });
    if (existing.isDefault) {
      // O padrão removido passa o bastão p/ o próximo contato (por nome).
      const next = await tx.propertyContact.findFirst({
        where: { propertyId: params.id },
        orderBy: { name: "asc" },
      });
      if (next) {
        await tx.propertyContact.update({
          where: { id: next.id },
          data: { isDefault: true },
        });
      }
    }
  });

  return NextResponse.json({ ok: true });
}
