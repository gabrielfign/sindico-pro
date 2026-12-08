import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { uploadFile, generateFilePath } from "@/lib/supabase";

/**
 * POST /api/upload — único caminho de upload do Sindico Pro (D3).
 *
 * Destino: Supabase Storage, bucket `uploads`, path
 * `${organizationId}/${propertyId}/<timestamp>-<nome-seguro>`. A Vercel não
 * tem disco persistente; nunca voltar a `public/uploads/` como na origem.
 *
 * ## Limites (por tipo — `kind` no formData)
 * - `avatar`: 5 MB (mesmo limite da origem).
 * - demais (`document`, `photo`, `video`, ausente): 10 MB.
 *
 * ## Limite real na Vercel
 * API Routes serverless têm payload máximo de ~4,5 MB. Na prática, uploads
 * acima de ~4,5 MB falham antes de chegar aqui quando rodando na Vercel
 * (em `next dev` local o limite não se aplica). Uploads maiores vão por
 * URL assinada direta no Supabase Storage (`POST /api/upload/sign`,
 * Bloco 4) — o navegador sobe direto ao Storage e só depois cria o
 * registro no banco.
 *
 * ## Segurança
 * Exige sessão válida (`requireAuth`) e organização ativa. Quando
 * `propertyId` é informado, o empreendimento precisa pertencer à
 * organização da sessão — sem isso, um usuário poderia gravar arquivos
 * no prefixo de outra org.
 */
const MAX_FILE_SIZE_BY_KIND: Record<string, number> = {
  avatar: 5 * 1024 * 1024, // 5 MB
  document: 10 * 1024 * 1024, // 10 MB
  photo: 10 * 1024 * 1024, // 10 MB
  video: 10 * 1024 * 1024, // 10 MB
};
const DEFAULT_MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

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

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  if (!auth.orgId) {
    return NextResponse.json(
      { error: "Nenhuma organização ativa." },
      { status: 400 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("file") as File | null;
  const propertyId = formData.get("propertyId") as string | null;
  const kind = (formData.get("kind") as string | null) || "document";

  if (!file) {
    return NextResponse.json({ error: "Arquivo obrigatório." }, { status: 400 });
  }

  // Escopo por organização: o empreendimento precisa ser da org da sessão.
  if (propertyId) {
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
  }

  const maxSize = MAX_FILE_SIZE_BY_KIND[kind] ?? DEFAULT_MAX_FILE_SIZE;
  if (file.size > maxSize) {
    const maxMb = Math.round(maxSize / (1024 * 1024));
    return NextResponse.json(
      { error: `Arquivo muito grande. Máximo: ${maxMb} MB.` },
      { status: 400 }
    );
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    return NextResponse.json(
      { error: "Tipo de arquivo não permitido." },
      { status: 400 }
    );
  }

  const filePath = generateFilePath(
    auth.orgId,
    propertyId || "general",
    file.name
  );

  const buffer = Buffer.from(await file.arrayBuffer());

  try {
    const publicUrl = await uploadFile("uploads", filePath, buffer, file.type);

    const fileType = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
        ? "video"
        : "document";

    return NextResponse.json({
      url: publicUrl,
      name: file.name,
      type: fileType,
      size: file.size,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json(
      { error: "Erro ao fazer upload." },
      { status: 500 }
    );
  }
}
