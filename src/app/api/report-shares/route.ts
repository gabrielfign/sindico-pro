import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  buildShareViewUrl,
  generateShareToken,
  isReportShareType,
  shareExpiresAt,
  type ReportShareSnapshot,
} from "@/lib/reportShare";

const MAX_SNAPSHOT_CHARS = 1_500_000;

/**
 * POST /api/report-shares
 * Cria link público com snapshot do relatório (auth obrigatória).
 * TTL 5 dias, token 32 bytes (base64url), snapshot v1, máx. 1,5M chars.
 */
export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const raw = body as {
    propertyId?: unknown;
    reportType?: unknown;
    filterJson?: unknown;
    snapshot?: unknown;
  };

  const propertyId =
    typeof raw.propertyId === "string" ? raw.propertyId : "";
  if (!propertyId) {
    return NextResponse.json(
      { error: "propertyId inválido." },
      { status: 400 }
    );
  }

  if (!isReportShareType(raw.reportType)) {
    return NextResponse.json(
      { error: "reportType inválido." },
      { status: 400 }
    );
  }

  const snapshot = raw.snapshot as ReportShareSnapshot | undefined;
  if (
    !snapshot ||
    snapshot.version !== 1 ||
    snapshot.type !== raw.reportType ||
    !snapshot.property ||
    snapshot.property.id !== propertyId ||
    !snapshot.payload
  ) {
    return NextResponse.json(
      { error: "snapshot inválido ou inconsistente." },
      { status: 400 }
    );
  }

  const snapshotJson = JSON.stringify(snapshot);
  if (snapshotJson.length > MAX_SNAPSHOT_CHARS) {
    return NextResponse.json(
      { error: "Snapshot grande demais para compartilhar." },
      { status: 413 }
    );
  }

  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: auth.orgId },
    select: { id: true },
  });
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const filterJson =
    raw.filterJson === undefined || raw.filterJson === null
      ? "{}"
      : typeof raw.filterJson === "string"
        ? raw.filterJson
        : JSON.stringify(raw.filterJson);

  const now = new Date();
  const expiresAt = shareExpiresAt(now);
  const token = generateShareToken();

  const row = await prisma.reportShareLink.create({
    data: {
      token,
      propertyId,
      reportType: raw.reportType,
      filterJson,
      snapshotJson,
      createdByUserId: auth.user!.id,
      createdAt: now,
      expiresAt,
    },
  });

  const origin = request.headers.get("origin") || request.nextUrl.origin;
  const url = buildShareViewUrl(row.token, origin);

  return NextResponse.json({
    ok: true,
    id: row.id,
    token: row.token,
    url,
    expiresAt: row.expiresAt.toISOString(),
    ttlDays: 5,
  });
}
