import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import {
  buildFillSystemPrompt,
  looksLikeMeeting,
  looksLikeVisit,
  sanitizeFillResult,
} from "@/lib/aiReportFill";
import { hasPastDateHint } from "@/lib/formatDate";
import { isOpenAIConfigured, openaiChatJson } from "@/lib/openai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function fillOnce(user: string, sourceText: string, temperature = 0.2) {
  const raw = await openaiChatJson({
    system: buildFillSystemPrompt(),
    user,
    temperature,
  });
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("A IA retornou um formato inválido. Tente de novo.");
  }
  return sanitizeFillResult(parsed, sourceText);
}

function missingDueDatesWithPastHint(
  result: ReturnType<typeof sanitizeFillResult>,
  sourceText: string
): boolean {
  if (!hasPastDateHint(sourceText)) return false;
  const hasAnyDue =
    result.agendaItems.some((i) => i.dueDate) ||
    result.meetingActions.some((a) => a.dueDate);
  return !hasAnyDue;
}

export async function POST(request: NextRequest) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  if (!isOpenAIConfigured()) {
    return NextResponse.json(
      {
        error:
          "Assistente de IA não configurado neste ambiente. Configure a chave OPENAI_API_KEY para ativar o preenchimento por IA.",
      },
      { status: 503 }
    );
  }

  let body: { text?: string; propertyName?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido." }, { status: 400 });
  }

  const text = String(body.text || "").trim();
  if (text.length < 15) {
    return NextResponse.json(
      {
        error:
          "Escreva ou envie um pouco mais de contexto (mín. 15 caracteres).",
      },
      { status: 400 }
    );
  }

  if (text.length > 24000) {
    return NextResponse.json(
      { error: "Texto muito longo. Reduza o rascunho." },
      { status: 400 }
    );
  }

  const propertyName = String(body.propertyName || "").trim();
  const visitHint =
    looksLikeVisit(text) && !looksLikeMeeting(text)
      ? "ATENÇÃO: este texto é de VISTORIA/ACOMPANHAMENTO (pode ter vindo de áudio com erros). agendaType=acompanhamento. Crie UM agendaItem por área mencionada (Limpeza, Segurança, Jardinagem, Elétrica, etc.). Corrija mentalmente erros de STT (marginagem→Jardinagem, recombramento→acompanhamento). Não deixe só uma categoria se várias foram citadas."
      : null;
  const meetingHint = looksLikeMeeting(text)
    ? "ATENÇÃO: este texto é de REUNIÃO. Preencha meetingActions com UMA ação por encaminhamento/item numerado. Coloque cada prazo em dueDate (YYYY-MM-DD). Não deixe meetingActions vazio."
    : null;

  const userPrompt = [
    propertyName ? `Empreendimento: ${propertyName}` : null,
    visitHint || meetingHint,
    "Rascunho do operador:",
    text,
  ]
    .filter(Boolean)
    .join("\n\n");

  try {
    let result = await fillOnce(userPrompt, text, 0.2);

    // Retry se parecer reunião e a IA só resumiu sem ações
    if (looksLikeMeeting(text) && result.meetingActions.length === 0) {
      result = await fillOnce(
        `${userPrompt}\n\nRETRY: você esqueceu meetingActions. Liste agora cada encaminhamento como item separado em meetingActions, com dueDate quando houver prazo.`,
        text,
        0.35
      );
    }

    // Retry se reunião com ações mas nenhum prazo (comum em áudio)
    if (
      looksLikeMeeting(text) &&
      result.meetingActions.length > 0 &&
      result.meetingActions.every((a) => !a.dueDate)
    ) {
      result = await fillOnce(
        `${userPrompt}\n\nRETRY: o texto menciona prazo/data. Preencha dueDate (YYYY-MM-DD) em cada meetingAction que tiver prazo. Não coloque o prazo só em visitDate.`,
        text,
        0.3
      );
    }

    // Retry se texto cita demanda vencida/atrasada mas nenhum dueDate veio (F6:
    // a IA NÃO deve marcar prazos vencidos como resolvidos nem empurrá-los
    // para o futuro — o prazo vencido vai em dueDate, no passado).
    if (missingDueDatesWithPastHint(result, text)) {
      result = await fillOnce(
        `${userPrompt}\n\nRETRY: o texto menciona demanda VENCIDA ou ATRASADA com data (ex.: "vencida desde 10/06/2026"). Coloque essa data em dueDate (YYYY-MM-DD) — mesmo no passado. Não use visitDate como prazo.`,
        text,
        0.3
      );
    }

    // Retry se vistoria veio com poucas áreas (comum quando STT distorce)
    if (
      looksLikeVisit(text) &&
      !looksLikeMeeting(text) &&
      result.agendaItems.length < 2
    ) {
      result = await fillOnce(
        `${userPrompt}\n\nRETRY: liste TODAS as áreas citadas em agendaItems (Limpeza, Segurança, Jardinagem/Marginagem, Elétrica, etc.), cada uma num item. Inclua dueDate quando houver prazo perto da área.`,
        text,
        0.3
      );
    }

    if (
      !result.summary &&
      result.agendaItems.length === 0 &&
      result.meetingActions.length === 0
    ) {
      return NextResponse.json(
        {
          error:
            "Não conseguimos extrair dados úteis. Tente detalhar um pouco mais a visita.",
        },
        { status: 422 }
      );
    }

    return NextResponse.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro ao processar com IA.";
    console.error("[ai/fill-report]", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
