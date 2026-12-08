import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import {
  supabaseAdmin,
  generateFilePath,
} from "@/lib/supabase";

/**
 * POST /api/upload/sign — URL assinada para upload direto ao Supabase
 * Storage (Bloco 4, D3).
 *
 * Por que existe: API Routes serverless na Vercel têm payload máximo de
 * ~4,5 MB. Documentos da origem chegam a 50 MB e não passam pelo proxy
 * `POST /api/upload`. Aqui o navegador sobe o arquivo DIRETO ao Storage
 * (PUT na `signedUrl` devolvida) e só depois cria o registro no banco
 * (documento/ata) com o `publicUrl` retornado — o registro nunca é criado
 * antes do upload terminar.
 *
 * Fluxo do cliente (`src/lib/uploadClient.ts`):
 * 1. POST /api/upload/sign { propertyId, fileName, contentType, size }
 *    → { signedUrl, token, path, publicUrl }
 * 2. PUT signedUrl com o arquivo (header Content-Type = contentType).
 * 3. POST /api/properties/[id]/documents (ou /atas) com
 *    { fileUrl: publicUrl, fileName, fileType }.
 *
 * Segurança: exige sessão válida; o `propertyId` precisa pertencer à
 * organização da sessão (404 p/ acesso cruzado); o path é sempre
 * `${orgId}/${propertyId}/...` (o cliente não escolhe o path); tipos e
 * tamanho validados aqui (máx. 50 MB, mesmo limite da origem p/
 * documentos); a URL assinada expira em 1 hora.
 */
const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "video/mp4",
  "video/quicktime",
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

// Mesmo teto da origem p/ documentos (50 MB). O proxy /api/upload segue
// limitado a 10 MB (e ~4,5 MB reais na Vercel).
const MAX_SIGNED_SIZE = 50 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  if (!auth.orgId) {
    return NextResponse.json(
      { error: "Nenhuma organização ativa." },
      { status: 400 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const propertyId =
    typeof body.propertyId === "string" ? body.propertyId.trim() : "";
  const fileName =
    typeof body.fileName === "string" ? body.fileName.trim() : "";
  const contentType =
    typeof body.contentType === "string" ? body.contentType.trim() : "";
  const size = typeof body.size === "number" ? body.size : 0;

  if (!propertyId) {
    return NextResponse.json(
      { error: "Informe o empreendimento." },
      { status: 400 }
    );
  }
  if (!fileName) {
    return NextResponse.json(
      { error: "Informe o nome do arquivo." },
      { status: 400 }
    );
  }
  if (!contentType || !ALLOWED_TYPES.includes(contentType)) {
    return NextResponse.json(
      { error: "Tipo de arquivo não permitido." },
      { status: 400 }
    );
  }
  if (size <= 0 || size > MAX_SIGNED_SIZE) {
    return NextResponse.json(
      { error: "Arquivo muito grande. Máximo: 50 MB." },
      { status: 400 }
    );
  }

  // Escopo por organização: o empreendimento precisa ser da org da sessão.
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

  const path = generateFilePath(auth.orgId, property.id, fileName);

  const { data, error } = await supabaseAdmin.storage
    .from("uploads")
    .createSignedUploadUrl(path);

  if (error || !data) {
    console.error("Signed upload URL error:", error);
    return NextResponse.json(
      { error: "Não foi possível preparar o upload." },
      { status: 500 }
    );
  }

  const { data: urlData } = supabaseAdmin.storage
    .from("uploads")
    .getPublicUrl(path);

  return NextResponse.json({
    signedUrl: data.signedUrl,
    token: data.token,
    path: data.path,
    publicUrl: urlData.publicUrl,
  });
}
