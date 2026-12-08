/**
 * Cliente mínimo OpenAI via fetch (sem SDK).
 * Texto: gpt-4.1-nano (barato). Áudio: gpt-4o-transcribe (mais fiel que mini).
 *
 * Portado do SYNDIC-APP (lib/openai.ts) com rebranding para Sindico Pro.
 * Sem OPENAI_API_KEY, isOpenAIConfigured() é false e as rotas /api/ai/*
 * respondem 503 com mensagem clara (degradação graciosa).
 */

export function isOpenAIConfigured(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function openaiTextModel(): string {
  return process.env.OPENAI_TEXT_MODEL?.trim() || "gpt-4.1-nano";
}

export function openaiTranscribeModel(): string {
  return (
    process.env.OPENAI_TRANSCRIBE_MODEL?.trim() || "gpt-4o-transcribe"
  );
}

/** Vocabulário / contexto para viesar STT em PT-BR condominial. */
export const TRANSCRIBE_DOMAIN_PROMPT = `Transcrição em português do Brasil de relatório de vistoria ou reunião de condomínio (Sindico Pro).
Use os termos corretos quando soar parecido: acompanhamento, vistoria, reunião, assembleia, conselho, limpeza, segurança, jardinagem, portaria, elétrica, hidráulica, elevadores, fachada, impermeabilização, orçamento, encaminhamento, síndico, fornecedor, prazo, áreas comuns, poda, portão, quadro elétrico.
Não invente frases. Não resuma. Transcreva o que foi dito, com pontuação simples.`;

function apiKey(): string {
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) throw new Error("OPENAI_API_KEY não configurada.");
  return key;
}

export async function openaiChatJson(params: {
  system: string;
  user: string;
  temperature?: number;
}): Promise<string> {
  const model = openaiTextModel();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: params.temperature ?? 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.user },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `OpenAI chat falhou (${res.status}): ${errText.slice(0, 400)}`
    );
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Resposta vazia da OpenAI.");
  return content;
}

export async function openaiChatText(params: {
  system: string;
  user: string;
  temperature?: number;
}): Promise<string> {
  const model = openaiTextModel();
  const res = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model,
      temperature: params.temperature ?? 0.1,
      messages: [
        { role: "system", content: params.system },
        { role: "user", content: params.user },
      ],
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `OpenAI chat falhou (${res.status}): ${errText.slice(0, 400)}`
    );
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  const content = data.choices?.[0]?.message?.content;
  if (!content) throw new Error("Resposta vazia da OpenAI.");
  return content.trim();
}

/**
 * Corrige erros óbvios de STT sem inventar conteúdo novo.
 * Ex.: "Marginagem" → "Jardinagem", "recombramento" → "acompanhamento".
 */
export async function openaiPolishTranscription(raw: string): Promise<string> {
  const text = raw.trim();
  if (text.length < 8) return text;

  try {
    const polished = await openaiChatText({
      temperature: 0,
      system: `Você corrige transcrições de áudio (STT) de relatórios de condomínio em português do Brasil.
Regras:
- Corrija só erros óbvios de reconhecimento de fala e pontuação.
- Preserve o sentido e a ordem; NÃO invente fatos, áreas ou prazos.
- Troque termos distorcidos pelos corretos quando for claro:
  recombramento/acompanhamento → acompanhamento
  marginagem/jardinação → jardinagem
  eletrico/eletrica → elétrica
  hidraulica → hidráulica
  reuniao → reunião
  sindico → síndico
- Mantenha datas como foram ditas (ex.: 28/07).
- Responda SOMENTE com o texto corrigido, sem aspas nem comentário.`,
      user: text,
    });
    // Segurança: se o modelo “sumiu” com o conteúdo, mantém o original
    if (!polished || polished.length < text.length * 0.4) return text;
    return polished;
  } catch {
    return text;
  }
}

export async function openaiTranscribe(
  file: Blob,
  filename: string
): Promise<string> {
  const form = new FormData();
  form.append("file", file, filename);
  form.append("model", openaiTranscribeModel());
  form.append("language", "pt");
  form.append("response_format", "json");
  form.append("temperature", "0");
  form.append("prompt", TRANSCRIBE_DOMAIN_PROMPT);

  const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey()}` },
    body: form,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    // Fallback: mini → whisper-1
    if (res.status === 400 || res.status === 404) {
      return openaiTranscribeFallbackChain(file, filename);
    }
    throw new Error(
      `Transcrição falhou (${res.status}): ${errText.slice(0, 400)}`
    );
  }

  const data = (await res.json()) as { text?: string };
  return (data.text || "").trim();
}

async function openaiTranscribeFallbackChain(
  file: Blob,
  filename: string
): Promise<string> {
  const attempts: { model: string; withPrompt: boolean }[] = [
    { model: "gpt-4o-mini-transcribe", withPrompt: true },
    { model: "whisper-1", withPrompt: true },
  ];

  let lastError = "Transcrição falhou.";
  for (const attempt of attempts) {
    const form = new FormData();
    form.append("file", file, filename);
    form.append("model", attempt.model);
    form.append("language", "pt");
    form.append("response_format", "json");
    if (attempt.withPrompt) {
      form.append("prompt", TRANSCRIBE_DOMAIN_PROMPT);
    }
    if (attempt.model !== "whisper-1") {
      form.append("temperature", "0");
    }

    const res = await fetch("https://api.openai.com/v1/audio/transcriptions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey()}` },
      body: form,
    });

    if (res.ok) {
      const data = (await res.json()) as { text?: string };
      return (data.text || "").trim();
    }
    lastError = await res.text().catch(() => "");
  }

  throw new Error(`Transcrição falhou: ${lastError.slice(0, 400)}`);
}
