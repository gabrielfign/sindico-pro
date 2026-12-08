import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import {
  isOpenAIConfigured,
  openaiPolishTranscription,
  openaiTranscribe,
} from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;
const ALLOWED_AUDIO = new Set([
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/ogg",
  "audio/m4a",
  "audio/x-m4a",
  "video/webm", // MediaRecorder às vezes envia assim
]);

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  if (!isOpenAIConfigured()) {
    return NextResponse.json(
      {
        error:
          "Assistente de IA não configurado neste ambiente. Configure a chave OPENAI_API_KEY para ativar a transcrição de áudio.",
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
      { error: "Arquivo de áudio obrigatório." },
      { status: 400 }
    );
  }

  if (file.size > MAX_AUDIO_BYTES) {
    return NextResponse.json(
      { error: "Áudio muito grande (máx. 25 MB)." },
      { status: 400 }
    );
  }

  const type = file.type || "application/octet-stream";
  const name = file.name || "audio.webm";
  const lower = name.toLowerCase();
  const extOk =
    lower.endsWith(".webm") ||
    lower.endsWith(".mp3") ||
    lower.endsWith(".mp4") ||
    lower.endsWith(".m4a") ||
    lower.endsWith(".wav") ||
    lower.endsWith(".ogg") ||
    lower.endsWith(".mpeg");

  if (!ALLOWED_AUDIO.has(type) && !extOk) {
    return NextResponse.json(
      { error: "Formato de áudio não suportado." },
      { status: 400 }
    );
  }

  try {
    const raw = await openaiTranscribe(file, name);
    if (!raw) {
      return NextResponse.json(
        { error: "Não foi possível entender o áudio. Tente gravar de novo." },
        { status: 422 }
      );
    }

    // Corrige distorções típicas de STT (Marginagem→Jardinagem, etc.)
    const text = await openaiPolishTranscription(raw);

    return NextResponse.json({
      text,
      rawText: text !== raw ? raw : undefined,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao transcrever áudio.";
    console.error("[ai/transcribe]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
