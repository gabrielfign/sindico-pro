import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isShareExpired, parseSnapshot } from "@/lib/reportShare";

/**
 * GET /api/r/[token] — público (sem auth).
 * Retorna snapshot se válido; 404 se ausente/expirado/revogado.
 * Cada leitura válida incrementa accessCount.
 */
export async function GET(
  _request: NextRequest,
  { params }: { params: { token: string } }
) {
  const token = decodeURIComponent(params.token || "").trim();
  if (!token || token.length < 20) {
    return NextResponse.json({ error: "not_found" }, { status: 404 });
  }

  const row = await prisma.reportShareLink.findUnique({
    where: { token },
    select: {
      id: true,
      reportType: true,
      snapshotJson: true,
      expiresAt: true,
      revokedAt: true,
      createdAt: true,
      propertyId: true,
    },
  });

  if (!row || isShareExpired(row.expiresAt, row.revokedAt)) {
    return NextResponse.json(
      {
        error: "expired_or_missing",
        message: "Este relatório não está mais disponível.",
      },
      { status: 404 }
    );
  }

  const snapshot = parseSnapshot(row.snapshotJson);
  if (!snapshot) {
    return NextResponse.json({ error: "invalid_snapshot" }, { status: 404 });
  }

  void prisma.reportShareLink
    .update({
      where: { id: row.id },
      data: { accessCount: { increment: 1 } },
    })
    .catch(() => {});

  return NextResponse.json({
    ok: true,
    reportType: row.reportType,
    expiresAt: row.expiresAt.toISOString(),
    createdAt: row.createdAt.toISOString(),
    snapshot,
  });
}
