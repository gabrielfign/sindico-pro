import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { parsePayloadV2, resolvePublicLinkStatus } from "@/lib/supervision";

export const dynamic = "force-dynamic";

export async function POST(
  request: NextRequest,
  { params }: { params: { token: string } }
) {
  const clean = decodeURIComponent(params.token || "").trim();
  if (!clean || clean.length < 20) {
    return NextResponse.json({ error: "Link inválido." }, { status: 404 });
  }
  const row = await prisma.supervisionRequest.findUnique({
    where: { token: clean },
    select: { id: true, expiresAt: true, submittedAt: true },
  });
  if (!row) {
    return NextResponse.json({ error: "Link não encontrado." }, { status: 404 });
  }
  const status = resolvePublicLinkStatus({
    exists: true,
    expiresAt: row.expiresAt,
    submittedAt: row.submittedAt,
  });
  if (status !== "fill") {
    return NextResponse.json({ error: "Não é possível salvar rascunho." }, { status: 409 });
  }
  const body = await request.json().catch(() => ({}));
  const payload = parsePayloadV2(body.payload);
  const header = {
    shift: typeof body.shift === "string" ? body.shift : "",
    responsibleName: typeof body.responsibleName === "string" ? body.responsibleName : "",
    responsibleRole: typeof body.responsibleRole === "string" ? body.responsibleRole : "",
  };
  await prisma.supervisionRequest.update({
    where: { id: row.id },
    data: { draftJson: JSON.stringify({ ...payload, header }) },
  });
  return NextResponse.json({ ok: true });
}
