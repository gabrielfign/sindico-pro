/**
 * Prompt + validação para preencher o formulário de novo relatório
 * a partir de texto livre (digitado, transcrito ou extraído de documento).
 */

import type {
  AiFilledAgendaItem,
  AiFilledMeetingAction,
  AiReportFillResult,
} from "@/lib/aiReportTypes";
import {
  AGENDA_TAXONOMY,
  MEETING_SUBTYPES,
  normalizeMeetingSubtype,
} from "@/lib/agendaTaxonomy";
import {
  extractFirstDateFromText,
  hasPastDateHint,
  parseDateOnly,
  toISODateLocal,
} from "@/lib/formatDate";

export type {
  AiFilledAgendaItem,
  AiFilledMeetingAction,
  AiReportFillResult,
} from "@/lib/aiReportTypes";

export { AGENDA_TAXONOMY } from "@/lib/agendaTaxonomy";

/** @deprecated Use MEETING_SUBTYPES — mantido para imports legados. */
export const MEETING_TYPES = [
  ...MEETING_SUBTYPES,
  "Condômino",
] as const;

export function looksLikeMeeting(text: string): boolean {
  return /\b(reuni[aã]o|reuniao|assembleia|conselho|ata\b|encaminhamento|pauta)\b/i.test(
    text
  );
}

/** Vistoria / checklist — inclusive erros comuns de STT. */
export function looksLikeVisit(text: string): boolean {
  return /\b(vistoria|acompanhamento|recombramento|visita\s+t[eé]cnica|checklist|port[aã]o|jardinagem|marginagem|limpeza|el[eé]trica|hidr[aá]ulica|poda|quadro)\b/i.test(
    text
  );
}

/** Alias / erros de áudio → categoria da taxonomia. */
const CATEGORY_SPEECH_HINTS: {
  groupName: string;
  category: string;
  patterns: RegExp[];
}[] = [
  {
    groupName: "Operação",
    category: "Limpeza",
    patterns: [/\blimpeza\b/i, /\b[aá]reas?\s+comuns?\b/i],
  },
  {
    groupName: "Operação",
    category: "Segurança",
    patterns: [/\bseguran[cç]a\b/i, /\bport[aã]o\b/i, /\bc[aâ]meras?\b/i],
  },
  {
    groupName: "Operação",
    category: "Jardinagem",
    patterns: [
      /\bjardinagem\b/i,
      /\bmarginagem\b/i,
      /\bjardina[cç][aã]o\b/i,
      /\bpoda\b/i,
    ],
  },
  {
    groupName: "Operação",
    category: "Portaria",
    patterns: [/\bportaria\b/i, /\bporteiro\b/i],
  },
  {
    groupName: "Operação",
    category: "Manutenção",
    patterns: [/\bmanuten[cç][aã]o\b/i],
  },
  {
    groupName: "Infraestrutura",
    category: "Elétrica",
    patterns: [/\bel[eé]trica\b/i, /\bquadro\s+(do\s+)?t[eé]rreo\b/i, /\bquadro\b/i],
  },
  {
    groupName: "Infraestrutura",
    category: "Hidráulica",
    patterns: [/\bhidr[aá]ulica\b/i, /\bvazamento\b/i, /\bbomba\b/i],
  },
  {
    groupName: "Infraestrutura",
    category: "Elevadores",
    patterns: [/\belevadores?\b/i],
  },
  {
    groupName: "Infraestrutura",
    category: "Fachada/Impermeabilização",
    patterns: [/\bfachada\b/i, /\bimpermeabiliza/i],
  },
  {
    groupName: "Infraestrutura",
    category: "Obras",
    patterns: [/\bobras?\b/i],
  },
];

function snippetAround(text: string, index: number, radius = 100): string {
  // Só para frente — texto anterior costuma ser outra área (e outra data)
  const end = Math.min(text.length, index + radius);
  return text.slice(index, end).replace(/\s+/g, " ").trim();
}

/** Prazo costuma vir DEPOIS da área citada — evita herdar data da frase anterior. */
function dueDateAfterMention(
  text: string,
  matchIndex: number,
  matchLength: number
): string | null {
  const after = text.slice(
    matchIndex + matchLength,
    matchIndex + matchLength + 160
  );
  const nextTopic = after.search(
    /\b(?:limpeza|seguran[cç]a|jardinagem|marginagem|el[eé]trica|hidr[aá]ulica|elevadores?|portaria|manuten[cç][aã]o|poda)\b/i
  );
  const window = nextTopic >= 0 ? after.slice(0, nextTopic) : after;
  const due = extractFirstDateFromText(window, new Date(), {
    preferPast: hasPastDateHint(text),
  });
  return due ? toISODateLocal(due) : null;
}

/**
 * Recupera categorias da taxonomia a partir do texto (útil quando o STT
 * distorce e a IA só devolve 1 item, ex.: só Elétrica).
 */
export function inferAgendaItemsFromText(text: string): AiFilledAgendaItem[] {
  if (!text.trim()) return [];
  const found: AiFilledAgendaItem[] = [];
  const seen = new Set<string>();

  for (const hint of CATEGORY_SPEECH_HINTS) {
    const key = `${hint.groupName}::${hint.category}`;
    if (seen.has(key)) continue;
    for (const re of hint.patterns) {
      const m = re.exec(text);
      if (!m) continue;
      const snippet = snippetAround(text, m.index);
      found.push({
        groupName: hint.groupName,
        category: hint.category,
        description: snippet,
        dueDate: dueDateAfterMention(text, m.index, m[0].length),
      });
      seen.add(key);
      break;
    }
  }
  return found;
}

function mergeAgendaItems(
  primary: AiFilledAgendaItem[],
  inferred: AiFilledAgendaItem[]
): AiFilledAgendaItem[] {
  const map = new Map<string, AiFilledAgendaItem>();
  for (const item of primary) {
    map.set(`${item.groupName}::${item.category}`, { ...item });
  }
  for (const item of inferred) {
    const key = `${item.groupName}::${item.category}`;
    const prev = map.get(key);
    if (!prev) {
      map.set(key, item);
      continue;
    }
    map.set(key, {
      ...prev,
      description: prev.description || item.description,
      dueDate: prev.dueDate || item.dueDate,
    });
  }
  return Array.from(map.values());
}

function taxonomyPromptBlock(): string {
  return Object.entries(AGENDA_TAXONOMY)
    .map(([group, cats]) => `- ${group}: ${cats.join(", ")}`)
    .join("\n");
}

export function buildFillSystemPrompt(): string {
  const today = toISODateLocal(new Date());
  return `Você é assistente do Sindico Pro (gestão profissional de condomínios).
Sua tarefa: transformar um rascunho em português (vistoria, reunião ou anotações — inclusive texto TRANSCRITO DE ÁUDIO) no JSON do formulário de relatório de atividade.

Regras gerais:
- Responda APENAS JSON válido, sem markdown.
- summary: 2–4 frases, tom profissional. NÃO use o summary para listar ações — ações vão em meetingActions ou agendaItems.
- title: curto (máx 80 chars), inclua o nome do empreendimento se souber.
- visitDate: YYYY-MM-DD só se for a data em que a visita/reunião ACONTECEU; senão null.
- dueDate (prazo de ação): SEMPRE que o texto mencionar prazo, prazo final, "até", "para o dia", "dia X", "X/Y", "X de mês", converta para YYYY-MM-DD na ação correspondente.
- Demandas VENCIDAS / ATRASADAS: se o texto disser "vencida", "atrasada", "desde o dia D", "vencida desde D", use essa data EXATA em dueDate — inclusive se D for ANTERIOR a hoje. Nunca empurre prazo vencido para o futuro.
- Hoje (referência): ${today}.
  - "até sexta" / "até sexta-feira" → próxima sexta a partir de hoje
  - "quarta que vem" / "próxima quarta" → próxima quarta
  - "dia 20", "20/07", "20 de julho", "vinte de julho" → data concreta YYYY-MM-DD (use o ano vigente se omitido)
  - "em 10 dias" → some 10 dias a partir de hoje
- Texto de áudio costuma ser corrido, sem pontuação e COM ERROS DE STT — interprete o sentido:
  "recombramento" ≈ acompanhamento, "marginagem" ≈ jardinagem, "eletrica" ≈ elétrica.
- Em vistoria/acompanhamento, crie UM agendaItem por área mencionada (Limpeza, Segurança, Jardinagem, Elétrica, etc.), mesmo que o texto esteja bagunçado.
- Não invente fatos. Se incerto no conteúdo, omita; mas NÃO omita dueDate se houver qualquer indício de prazo.

Tipo de agenda (fluxo unificado — sem escolha manual de cards):
- reunião / assembleia / conselho / ata / "tivemos uma reunião" → agendaType "reuniao"; marque implicitamente Gestão→Reunião
- vistoria / acompanhamento / checklist de áreas / "visita técnica" → agendaType "acompanhamento"
- meetingType (só reuniao): um de ${MEETING_SUBTYPES.join(", ")} (Condômino legado → use "Outro")
- Um relatório pode ter agendaItems de vistoria E meetingActions se o texto citar ambos

OBRIGATÓRIO em reunião (agendaType "reuniao"):
- Para CADA encaminhamento, decisão, cobrança, tarefa ou item numerado do texto, crie UM objeto em meetingActions.
- NUNCA deixe meetingActions vazio se o texto listar encaminhamentos OU mencionar tarefas com prazo.
- Se houver só uma menção genérica de reunião + um prazo, crie ao menos UMA meetingAction com esse prazo em dueDate.
- category = título curto da ação (ex.: "Cobrar fornecedor do elevador 2")
- description = detalhes / responsável / contexto
- dueDate = prazo da ação (NÃO coloque o prazo só em visitDate)
- agendaItems deve ser [] em reunião

OBRIGATÓRIO em acompanhamento (agendaType "acompanhamento"):
- Use somente categorias da taxonomia abaixo (não invente nomes).
- meetingActions deve ser []
- Preencha agendaItems com as áreas mencionadas; dueDate quando houver prazo

Taxonomia de acompanhamento:
${taxonomyPromptBlock()}

Exemplo reunião (siga este padrão — inclusive fala/áudio):
Texto: "Na reunião de conselho pedi pra cobrar o elevador até dia 25 de julho e orçamento da hidráulica pra 20/08."
JSON:
{
  "agendaType": "reuniao",
  "meetingType": "Conselho",
  "title": "Reunião de Conselho",
  "summary": "Reunião de Conselho com encaminhamentos de manutenção e orçamento.",
  "visitDate": null,
  "agendaItems": [],
  "meetingActions": [
    { "category": "Cobrar fornecedor do elevador", "description": "Cobrar prazo de conclusão da manutenção.", "dueDate": "${today.slice(0, 4)}-07-25" },
    { "category": "Orçamento da hidráulica", "description": "Levantar propostas.", "dueDate": "${today.slice(0, 4)}-08-20" }
  ]
}

Exemplo acompanhamento a partir de áudio distorcido (NÃO ignore áreas):
Texto: "recombramento, limpeza área comum ok, segurança portão lento revisar até 28/07, marginagem poda atrasada, elétrica quadro do térreo aquecendo urgente"
JSON:
{
  "agendaType": "acompanhamento",
  "meetingType": "",
  "title": "Vistoria de acompanhamento",
  "summary": "Visita técnica com pendências de segurança, jardinagem e elétrica.",
  "visitDate": null,
  "agendaItems": [
    { "groupName": "Operação", "category": "Limpeza", "description": "Áreas comuns ok.", "dueDate": null },
    { "groupName": "Operação", "category": "Segurança", "description": "Portão lento — revisar.", "dueDate": "${today.slice(0, 4)}-07-28" },
    { "groupName": "Operação", "category": "Jardinagem", "description": "Poda atrasada.", "dueDate": null },
    { "groupName": "Infraestrutura", "category": "Elétrica", "description": "Quadro do térreo aquecendo — urgente.", "dueDate": null }
  ],
  "meetingActions": []
}

Formato JSON de resposta:
{
  "agendaType": "" | "acompanhamento" | "reuniao",
  "meetingType": "",
  "title": "",
  "summary": "",
  "visitDate": null,
  "agendaItems": [{ "groupName": "", "category": "", "description": "", "dueDate": null }],
  "meetingActions": [{ "category": "", "description": "", "dueDate": null }]
}`;
}

function normalizeDue(value: unknown): string | null {
  if (value == null || value === "") return null;
  const d = parseDateOnly(typeof value === "string" ? value : String(value));
  return d ? toISODateLocal(d) : null;
}

/** Se a ação não tem prazo, tenta achar data no próprio texto da ação ou no rascunho. */
function enrichActionDueDates(
  actions: AiFilledMeetingAction[],
  sourceText: string
): AiFilledMeetingAction[] {
  if (actions.length === 0) return actions;

  const preferPast = hasPastDateHint(sourceText);
  const globalDate = extractFirstDateFromText(sourceText, new Date(), {
    preferPast,
  });
  const globalIso = globalDate ? toISODateLocal(globalDate) : null;

  return actions.map((action) => {
    if (action.dueDate) return action;
    const local = extractFirstDateFromText(
      `${action.category} ${action.description}`,
      new Date(),
      { preferPast }
    );
    if (local) {
      return { ...action, dueDate: toISODateLocal(local) };
    }
    if (globalIso && actions.every((a) => !a.dueDate)) {
      return { ...action, dueDate: globalIso };
    }
    return action;
  });
}

function enrichAgendaDueDates(
  items: AiFilledAgendaItem[],
  sourceText: string
): AiFilledAgendaItem[] {
  if (items.length === 0) return items;
  const preferPast = hasPastDateHint(sourceText);
  const globalDate = extractFirstDateFromText(sourceText, new Date(), {
    preferPast,
  });
  const globalIso = globalDate ? toISODateLocal(globalDate) : null;
  const allMissing = items.every((i) => !i.dueDate);

  return items.map((item) => {
    if (item.dueDate) return item;
    const lead = new RegExp(
      `^${item.category.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
      "i"
    );
    const leadMatch = lead.exec(item.description);
    const fromDesc = dueDateAfterMention(
      item.description,
      0,
      leadMatch ? leadMatch[0].length : 0
    );
    if (fromDesc) return { ...item, dueDate: fromDesc };
    if (allMissing && globalIso) {
      return { ...item, dueDate: globalIso };
    }
    return item;
  });
}

export function sanitizeFillResult(
  raw: unknown,
  sourceText = ""
): AiReportFillResult {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const agendaTypeRaw = String(obj.agendaType || "");
  const agendaType: AiReportFillResult["agendaType"] =
    agendaTypeRaw === "reuniao" || agendaTypeRaw === "acompanhamento"
      ? agendaTypeRaw
      : "";

  let meetingType = normalizeMeetingSubtype(String(obj.meetingType || ""));
  if (
    meetingType &&
    !MEETING_SUBTYPES.includes(meetingType as (typeof MEETING_SUBTYPES)[number])
  ) {
    meetingType = "";
  }

  const allowed = new Map<string, Set<string>>();
  for (const [g, cats] of Object.entries(AGENDA_TAXONOMY)) {
    allowed.set(g, new Set(cats));
  }

  const agendaItems: AiFilledAgendaItem[] = [];
  if (Array.isArray(obj.agendaItems)) {
    for (const item of obj.agendaItems) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const groupName = String(row.groupName || "").trim();
      const category = String(row.category || "").trim();
      const cats = allowed.get(groupName);
      if (!cats || !cats.has(category)) continue;
      agendaItems.push({
        groupName,
        category,
        description: String(row.description || "").trim(),
        dueDate: normalizeDue(row.dueDate),
      });
    }
  }

  const meetingActions: AiFilledMeetingAction[] = [];
  const pushMeeting = (row: Record<string, unknown>) => {
    const category = String(
      row.category || row.title || row.acao || row.action || ""
    ).trim();
    const description = String(
      row.description || row.detalhes || row.details || ""
    ).trim();
    if (!category && !description) return;
    meetingActions.push({
      category: category || "Ação",
      description,
      dueDate: normalizeDue(row.dueDate ?? row.prazo ?? row.deadline),
    });
  };

  const meetingBuckets = [
    obj.meetingActions,
    obj.actions,
    obj.acoes,
    obj.encaminhamentos,
  ];
  for (const bucket of meetingBuckets) {
    if (!Array.isArray(bucket)) continue;
    for (const item of bucket) {
      if (!item || typeof item !== "object") continue;
      pushMeeting(item as Record<string, unknown>);
    }
  }

  if (meetingActions.length === 0 && Array.isArray(obj.agendaItems)) {
    for (const item of obj.agendaItems) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const g = String(row.groupName || "").toLowerCase();
      if (g !== "reunião" && g !== "reuniao") continue;
      pushMeeting(row);
    }
  }

  // Se o texto é de reunião e a IA não trouxe ações, cria 1 ação a partir do rascunho
  // (evita zerar o formulário em áudios curtos).
  if (
    meetingActions.length === 0 &&
    sourceText &&
    looksLikeMeeting(sourceText)
  ) {
    const preferPast = hasPastDateHint(sourceText);
    const due = extractFirstDateFromText(sourceText, new Date(), { preferPast });
    meetingActions.push({
      category: "Encaminhamento da reunião",
      description: sourceText.trim().slice(0, 280),
      dueDate: due ? toISODateLocal(due) : null,
    });
  }

  // Recupera áreas que a IA/STT deixou passar (ex.: só veio Elétrica).
  const inferred = sourceText ? inferAgendaItemsFromText(sourceText) : [];
  const mergedAgenda = mergeAgendaItems(agendaItems, inferred);

  const isVisit =
    sourceText &&
    looksLikeVisit(sourceText) &&
    !looksLikeMeeting(sourceText);

  // Preferência: reunião explícita → reuniao; vistoria → acompanhamento.
  // (Antes, agendaType "acompanhamento" + meetingActions descartava as ações.)
  let finalType = agendaType;
  if (isVisit) {
    finalType = "acompanhamento";
  } else if (
    meetingActions.length > 0 ||
    (sourceText && looksLikeMeeting(sourceText))
  ) {
    finalType = "reuniao";
  } else if (mergedAgenda.length > 0) {
    finalType = "acompanhamento";
  }

  // Em vistoria pura, não manter ações de reunião inventadas
  if (finalType === "acompanhamento" && !looksLikeMeeting(sourceText)) {
    meetingActions.length = 0;
  }

  const enrichedMeetings = enrichActionDueDates(meetingActions, sourceText);
  let enrichedAgenda = enrichAgendaDueDates(mergedAgenda, sourceText);

  // Fluxo unificado: reunião + itens de vistoria no mesmo relatório
  if (finalType === "reuniao" && enrichedAgenda.length > 0) {
    // agendaItems de vistoria permanecem; meetingActions vão para o form separado
  } else if (finalType === "reuniao") {
    enrichedAgenda = [];
  }

  // Se visitDate veio preenchido e ações não têm prazo, e o texto tem data de prazo,
  // não “rouba” a data da visita — enrich já cuidou. Se visitDate parece prazo
  // e não há data de visita explícita, deixa visitDate null quando for só prazo.
  let visitDate = normalizeDue(obj.visitDate);
  if (
    finalType === "reuniao" &&
    visitDate &&
    enrichedMeetings.some((a) => a.dueDate === visitDate) &&
    !/\b(hoje|ontem|realizad[ao]|fizemos|tivemos)\b/i.test(sourceText)
  ) {
    // Prazo da ação não deve ficar só como visitDate
    const hasOtherVisitCue = /\b(visita|estivemos|estive)\b/i.test(sourceText);
    if (!hasOtherVisitCue) visitDate = null;
  }

  return {
    agendaType: finalType,
    meetingType: finalType === "reuniao" ? meetingType : "",
    title: String(obj.title || "").trim().slice(0, 120),
    summary: String(obj.summary || "").trim(),
    visitDate,
    agendaItems:
      finalType === "acompanhamento" || enrichedAgenda.length > 0
        ? enrichedAgenda
        : [],
    meetingActions: finalType === "reuniao" ? enrichedMeetings : [],
  };
}

export async function extractDocumentText(
  buffer: Buffer,
  filename: string,
  mimeType: string
): Promise<string> {
  const lower = filename.toLowerCase();
  const mime = mimeType.toLowerCase();

  if (
    mime.startsWith("text/") ||
    lower.endsWith(".txt") ||
    lower.endsWith(".md") ||
    lower.endsWith(".csv")
  ) {
    return buffer.toString("utf-8").trim();
  }

  if (
    mime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    lower.endsWith(".docx")
  ) {
    const mammoth = await import("mammoth");
    const result = await mammoth.extractRawText({ buffer });
    return (result.value || "").trim();
  }

  if (mime === "application/pdf" || lower.endsWith(".pdf")) {
    return extractPdfText(buffer);
  }

  if (lower.endsWith(".doc")) {
    throw new Error(
      "Arquivo .doc antigo não é suportado. Salve como .docx, .pdf ou .txt."
    );
  }

  throw new Error(
    "Formato não suportado. Use .txt, .md, .docx ou .pdf (texto)."
  );
}

async function extractPdfText(buffer: Buffer): Promise<string> {
  const { getData } = await import("pdf-parse/worker");
  const { PDFParse } = await import("pdf-parse");
  PDFParse.setWorker(getData());
  const parser = new PDFParse({ data: buffer });
  try {
    const result = await parser.getText();
    return (result.text || "").trim();
  } finally {
    await parser.destroy();
  }
}
