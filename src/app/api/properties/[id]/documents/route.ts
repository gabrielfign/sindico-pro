import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { normalizeDocKind } from "@/lib/propertyDocuments";
import { parseDateOnly } from "@/lib/formatDate";
import { supabaseAdmin } from "@/lib/supabase";

/** Empreendimento da org da sessão ou null (404 p/ acesso cruzado). */
async function findPropertyInOrg(orgId: string | undefined, id: string) {
  if (!orgId) return null;
  return prisma.property.findFirst({
    where: { id, organizationId: orgId },
    select: { id: true, name: true, sharePointFolderUrl: true },
  });
}

export interface StorageFileItem {
  name: string;
  url: string;
  size: number | null;
  updatedAt: string | null;
}

/**
 * Lista os arquivos do imóvel no Supabase Storage (D3 — substituto da
 * pasta SharePoint da origem, por D1). Todos os uploads do imóvel caem
 * em `${orgId}/${propertyId}/...` (`POST /api/upload` e URL assinada),
 * então listar esse prefixo reúne documentos, atas e demais arquivos.
 * Falha de Storage não quebra a listagem de documentos: retorna [].
 */
async function listPropertyFiles(
  orgId: string,
  propertyId: string
): Promise<StorageFileItem[]> {
  const prefix = `${orgId}/${propertyId}`;
  try {
    const { data, error } = await supabaseAdmin.storage
      .from("uploads")
      .list(prefix, {
        limit: 1000,
        sortBy: { column: "updated_at", order: "desc" },
      });
    if (error || !data) return [];
    const out: StorageFileItem[] = [];
    for (const entry of data) {
      // Entradas sem metadata são subpastas — a pasta do imóvel é plana.
      if (!entry.metadata) continue;
      const { data: urlData } = supabaseAdmin.storage
        .from("uploads")
        .getPublicUrl(`${prefix}/${entry.name}`);
      out.push({
        name: entry.name,
        url: urlData.publicUrl,
        size:
          typeof entry.metadata?.size === "number"
            ? entry.metadata.size
            : null,
        updatedAt: entry.updated_at ?? null,
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.id);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const documents = await prisma.propertyDocument.findMany({
    where: { propertyId: property.id },
    include: {
      uploadedBy: { select: { id: true, name: true } },
    },
    // Mesma ordenação da origem: por validade, depois mais recentes.
    orderBy: [{ validUntil: "asc" }, { createdAt: "desc" }],
  });

  const files = await listPropertyFiles(auth.orgId!, property.id);

  return NextResponse.json({ property, documents, files });
}

const MAX_TITLE_LENGTH = 160;

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.id);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const kind = normalizeDocKind(body.kind);
  const title = typeof body.title === "string" ? body.title.trim() : "";
  const notes = typeof body.notes === "string" ? body.notes.trim() : "";
  const fileUrl = typeof body.fileUrl === "string" ? body.fileUrl.trim() : "";
  const fileName =
    typeof body.fileName === "string" ? body.fileName.trim() : "";
  const fileType =
    typeof body.fileType === "string" ? body.fileType.trim() : "document";
  const validUntilRaw =
    typeof body.validUntil === "string" && body.validUntil.trim()
      ? body.validUntil.trim()
      : null;

  if (!title) {
    return NextResponse.json(
      { error: "Informe o que é o documento/contrato." },
      { status: 400 }
    );
  }
  if (title.length > MAX_TITLE_LENGTH) {
    return NextResponse.json(
      { error: "O título pode ter no máximo 160 caracteres." },
      { status: 400 }
    );
  }
  if (!fileUrl || !fileName) {
    return NextResponse.json(
      { error: "Envie o arquivo." },
      { status: 400 }
    );
  }

  // Como na origem, AMBOS (documento e contrato) exigem validade.
  if (!validUntilRaw) {
    return NextResponse.json(
      {
        error:
          kind === "contract"
            ? "Contrato precisa de data de vigência (validade)."
            : "Documento precisa de data de validade.",
      },
      { status: 400 }
    );
  }

  const validUntil = parseDateOnly(validUntilRaw);
  if (!validUntil) {
    return NextResponse.json(
      { error: "Data de validade inválida." },
      { status: 400 }
    );
  }

  const doc = await prisma.propertyDocument.create({
    data: {
      propertyId: property.id,
      kind,
      title,
      notes,
      fileUrl,
      fileName,
      fileType: fileType || "document",
      validUntil,
      uploadedById: auth.user!.id,
    },
    include: {
      uploadedBy: { select: { id: true, name: true } },
    },
  });

  return NextResponse.json(doc, { status: 201 });
}
