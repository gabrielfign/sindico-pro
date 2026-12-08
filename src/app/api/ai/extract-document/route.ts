import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { extractDocumentText } from "@/lib/aiReportFill";
import { isOpenAIConfigured } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_DOC_BYTES = 8 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  // A extração em si é local (pdf-parse/mammoth, sem chamada à OpenAI),
  // mas o assistente de IA é um recurso único: sem a chave configurada o
  // fluxo completo (extrair → preencher) não funciona, então o endpoint
  // responde 503 como os demais, em vez de um erro genérico.
  if (!isOpenAIConfigured()) {
    return NextResponse.json(
      {
        error:
          "Assistente de IA não configurado neste ambiente. Configure a chave OPENAI_API_KEY para ativar a leitura de documentos.",
      },
      { status: 503 }
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Formulário inválido." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Documento obrigatório." },
      { status: 400 }
    );
  }

  if (file.size > MAX_DOC_BYTES) {
    return NextResponse.json(
      { error: "Documento muito grande (máx. 8 MB)." },
      { status: 400 }
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const text = await extractDocumentText(buffer, file.name, file.type || "");
    const letters = (text.match(/[A-Za-zÀ-ÿ]/g) || []).length;
    if (!text || letters < 40) {
      return NextResponse.json(
        {
          error:
            "Não encontramos texto legível no arquivo. Use PDF com texto, DOCX ou TXT (não foto escaneada).",
        },
        { status: 422 }
      );
    }
    // Limite para não estourar tokens no fill
    const clipped = text.length > 20000 ? text.slice(0, 20000) : text;
    return NextResponse.json({
      text: clipped,
      truncated: text.length > 20000,
      filename: file.name,
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : "";
    console.error("[ai/extract-document]", raw || err);
    const message = /fake worker|pdf\.worker|Cannot find module/i.test(raw)
      ? "Não foi possível ler o PDF. Tente novamente ou envie DOCX / TXT."
      : raw || "Erro ao ler o documento.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
