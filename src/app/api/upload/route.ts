import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { uploadFile, generateFilePath } from "@/lib/supabase";

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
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

  if (!file) {
    return NextResponse.json({ error: "Arquivo obrigatório." }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "Arquivo muito grande. Máximo: 10 MB." },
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
