import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { deleteFile, publicUrlToStoragePath } from "@/lib/supabase";

async function findAta(
  orgId: string | undefined,
  propertyId: string,
  ataId: string
) {
  if (!orgId) return null;
  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: orgId },
    select: { id: true },
  });
  if (!property) return null;
  return prisma.propertyAta.findFirst({
    where: { id: ataId, propertyId: property.id },
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; ataId: string } }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const existing = await findAta(auth.orgId, params.id, params.ataId);
  if (!existing) {
    return NextResponse.json(
      { error: "Ata não encontrada." },
      { status: 404 }
    );
  }

  await prisma.propertyAta.delete({ where: { id: existing.id } });

  // Best-effort: apaga o arquivo do Storage (ver documents/[docId]).
  const storagePath = publicUrlToStoragePath(existing.fileUrl, "uploads");
  if (storagePath) {
    try {
      await deleteFile("uploads", storagePath);
    } catch (err) {
      console.error("Falha ao apagar arquivo do Storage:", err);
    }
  }

  return NextResponse.json({ ok: true });
}
