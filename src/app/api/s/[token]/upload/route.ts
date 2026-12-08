import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { resolvePublicLinkStatus } from "@/lib/supervision";
import { generateFilePath, uploadFile } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * POST /api/s/[token]/upload — fotos da supervisão (Bloco 6, D3).
 *
 * Sem login: a autorização é o próprio token do link (24h, envio único).
 * Só aceita enquanto o status do link é "fill" (rascunho/preenchimento).
 * Upload para o Supabase Storage (bucket `uploads`, público), path
 * `${orgId}/${propertyId}/supervision/...` — o cliente nunca escolhe o path.
 * Imagens apenas, até 50 MB (teto da origem; na Vercel o proxy rejeita
 * acima de ~4,5 MB — o PhotoField comprime no navegador antes de enviar).
 */
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_SIZE = 50 * 1024 * 1024;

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
    select: {
      expiresAt: true,
      submittedAt: true,
      property: { select: { id: true, organizationId: true } },
    },
  });
  if (!row || !row.property) {
    return NextResponse.json({ error: "Link não encontrado." }, { status: 404 });
  }

  const status = resolvePublicLinkStatus({
    exists: true,
    expiresAt: row.expiresAt,
    submittedAt: row.submittedAt,
  });
  if (status !== "fill") {
    return NextResponse.json(
      { error: "Não é possível anexar fotos neste link." },
      { status: 409 }
    );
  }

  const formData = await request.formData();
  const files = formData.getAll("files") as File[];
  if (!files.length) {
    return NextResponse.json({ error: "Nenhuma foto enviada." }, { status: 400 });
  }

  const uploaded: { url: string; type: "image"; name: string }[] = [];

  for (const file of files) {
    if (!ALLOWED.includes(file.type)) {
      return NextResponse.json(
        { error: `Tipo não permitido: ${file.type || file.name}` },
        { status: 400 }
      );
    }
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { error: `Arquivo muito grande: ${file.name}` },
        { status: 400 }
      );
    }
    const path = generateFilePath(
      row.property.organizationId,
      `${row.property.id}/supervision`,
      file.name
    );
    try {
      const url = await uploadFile(
        "uploads",
        path,
        Buffer.from(await file.arrayBuffer()),
        file.type
      );
      uploaded.push({ url, type: "image", name: file.name });
    } catch (err) {
      console.error("[supervision-upload] Falha no upload:", err);
      return NextResponse.json(
        { error: "Falha no envio da foto." },
        { status: 500 }
      );
    }
  }

  return NextResponse.json({ files: uploaded }, { status: 201 });
}
