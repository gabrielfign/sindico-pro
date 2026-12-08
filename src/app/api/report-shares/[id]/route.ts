import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

/**
 * DELETE /api/report-shares/[id] — revoga um link público de relatório
 * (marca revokedAt; o link passa a responder 404 em /r/[token] e
 * GET /api/r/[token]). Só para links de empreendimentos da org da sessão.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const row = await prisma.reportShareLink.findFirst({
    where: {
      id: params.id,
      property: { organizationId: auth.orgId },
    },
    select: { id: true, revokedAt: true },
  });

  if (!row) {
    return NextResponse.json(
      { error: "Link não encontrado." },
      { status: 404 }
    );
  }

  if (row.revokedAt) {
    return NextResponse.json({
      ok: true,
      revokedAt: row.revokedAt.toISOString(),
      alreadyRevoked: true,
    });
  }

  const updated = await prisma.reportShareLink.update({
    where: { id: row.id },
    data: { revokedAt: new Date() },
    select: { revokedAt: true },
  });

  return NextResponse.json({
    ok: true,
    revokedAt: updated.revokedAt!.toISOString(),
  });
}
