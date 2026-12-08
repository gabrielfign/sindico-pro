import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { deleteFile, publicUrlToStoragePath } from "@/lib/supabase";

async function findDocument(
  orgId: string | undefined,
  propertyId: string,
  docId: string
) {
  if (!orgId) return null;
  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: orgId },
    select: { id: true },
  });
  if (!property) return null;
  return prisma.propertyDocument.findFirst({
    where: { id: docId, propertyId: property.id },
  });
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string; docId: string } }
) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const existing = await findDocument(auth.orgId, params.id, params.docId);
  if (!existing) {
    return NextResponse.json(
      { error: "Documento não encontrado." },
      { status: 404 }
    );
  }

  await prisma.propertyDocument.delete({ where: { id: existing.id } });

  // Best-effort: apaga o arquivo do Storage. Se a URL não for do bucket
  // (ou a remoção falhar), o registro já foi excluído e não há erro p/ o
  // usuário — o arquivo órfão não aparece mais em nenhuma lista.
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
