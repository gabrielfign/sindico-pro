import { apiFetch } from "./authClient";

/**
 * Upload de arquivo de um empreendimento (documento/ata/foto) — Bloco 4.
 *
 * Arquivos pequenos (≤ 4 MB) vão pelo proxy `POST /api/upload`.
 * Arquivos maiores vão DIRETO ao Supabase Storage via URL assinada
 * (`POST /api/upload/sign` + PUT na `signedUrl`), porque API Routes na
 * Vercel têm payload máximo de ~4,5 MB — a origem aceitava até 50 MB.
 * O registro no banco (documento/ata) só é criado depois, pelo chamador,
 * com a URL devolvida aqui.
 */
export interface UploadedFileInfo {
  url: string;
  name: string;
  type: string; // "image" | "video" | "document"
  size: number;
}

const PROXY_LIMIT = 4 * 1024 * 1024; // 4 MB — abaixo do teto ~4,5 MB da Vercel

function fileCategory(mime: string): "image" | "video" | "document" {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "document";
}

export async function uploadFileForProperty(
  file: File,
  propertyId: string
): Promise<UploadedFileInfo> {
  const category = fileCategory(file.type);

  // Caminho pequeno: proxy existente.
  if (file.size <= PROXY_LIMIT) {
    const form = new FormData();
    form.append("file", file);
    form.append("propertyId", propertyId);
    form.append("kind", "document");
    const res = await apiFetch("/api/upload", { method: "POST", body: form });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || "Falha no upload.");
    }
    return {
      url: data.url as string,
      name: data.name as string,
      type: (data.type as string) || category,
      size: file.size,
    };
  }

  // Caminho grande: URL assinada direta ao Storage.
  const signRes = await apiFetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      propertyId,
      fileName: file.name,
      contentType: file.type,
      size: file.size,
    }),
  });
  const sign = await signRes.json().catch(() => ({}));
  if (!signRes.ok) {
    throw new Error(sign.error || "Não foi possível preparar o upload.");
  }

  const putRes = await fetch(sign.signedUrl as string, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!putRes.ok) {
    throw new Error("Falha ao enviar o arquivo ao armazenamento.");
  }

  return {
    url: sign.publicUrl as string,
    name: file.name,
    type: category,
    size: file.size,
  };
}
