import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import {
  isOpenAIConfigured,
  openaiTextModel,
  openaiTranscribeModel,
} from "@/lib/openai";

export const dynamic = "force-dynamic";

/**
 * Disponibilidade do assistente de IA.
 * Sem OPENAI_API_KEY retorna { available: false } — sem quebrar nada.
 * A chave nunca é vazada na resposta.
 */
export async function GET(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const available = isOpenAIConfigured();
  return NextResponse.json({
    available,
    // Compatibilidade com a origem (que devolvia `enabled`).
    enabled: available,
    textModel: available ? openaiTextModel() : null,
    transcribeModel: available ? openaiTranscribeModel() : null,
  });
}
