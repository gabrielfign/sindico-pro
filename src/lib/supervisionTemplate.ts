export function newSupervisionId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export const BLOCK_KINDS = [
  "checklist",
  "staff",
  "meter",
  "pool",
  "vendor",
  "ticket",
  "issue",
  "text",
] as const;

export type BlockKind = (typeof BLOCK_KINDS)[number];

export const BLOCK_KIND_LABELS: Record<BlockKind, string> = {
  checklist: "Vistoria (OK / atenção)",
  staff: "Efetivo (quantidade)",
  meter: "Leitura de medidor",
  pool: "Piscina (cloro / pH / temp.)",
  vendor: "Prestadores presentes",
  ticket: "Chamados abertos",
  issue: "Pendências",
  text: "Texto livre",
};

export interface TemplateItem {
  id: string;
  name: string;
  unit?: string;
  cloroMin?: number | null;
  cloroMax?: number | null;
  phMin?: number | null;
  phMax?: number | null;
  tempMin?: number | null;
  tempMax?: number | null;
  variationPct?: number | null;
}

export interface TemplateBlock {
  id: string;
  title: string;
  kind: BlockKind;
  hint?: string;
  items: TemplateItem[];
}

export interface SupervisionTemplate {
  deadlineHour: number;
  blocks: TemplateBlock[];
}

export const DEFAULT_POOL_RANGES = {
  cloroMin: 1,
  cloroMax: 3,
  phMin: 7.2,
  phMax: 7.8,
  tempMin: 26,
  tempMax: 32,
};

export const DEFAULT_METER_VARIATION_PCT = 25;

function item(name: string, extra: Partial<TemplateItem> = {}): TemplateItem {
  return { id: newSupervisionId(), name, ...extra };
}

function block(
  title: string,
  kind: BlockKind,
  items: TemplateItem[],
  hint?: string
): TemplateBlock {
  return { id: newSupervisionId(), title, kind, hint, items };
}

/** Modelo inicial — o preposto edita por empreendimento. */
export function defaultSupervisionTemplate(): SupervisionTemplate {
  return {
    deadlineHour: 20,
    blocks: [
      block(
        "Efetivo / equipes de plantão",
        "staff",
        [
          item("Portaria"),
          item("Limpeza"),
          item("Manutenção"),
          item("Jardinagem"),
          item("Guardião"),
        ],
        "Quantidade de pessoas por equipe no turno."
      ),
      block(
        "Sistemas prediais",
        "checklist",
        [
          item("Iluminação"),
          item("Bombas"),
          item("Pressurização"),
          item("Elevadores"),
        ],
        "Marque o status de cada sistema."
      ),
      block(
        "Rondas e vistorias técnicas",
        "checklist",
        [
          item("Casa de bombas"),
          item("Quadro elétrico"),
          item("Bomba de incêndio"),
        ]
      ),
      block("Áreas comuns", "checklist", [item("Área externa")]),
      block(
        "Leituras de medidores",
        "meter",
        [item("Hidrômetro geral", { unit: "m³" }), item("Energia geral", { unit: "kWh" })],
        "Informe a leitura do dia. Variação alta em relação ao dia anterior gera alerta."
      ),
      block(
        "Piscinas",
        "pool",
        [],
        "Cadastre cada piscina. Valores fora da faixa viram ponto de atenção."
      ),
      block(
        "Prestadores presentes",
        "vendor",
        [],
        "Empresa e atividade executada no dia."
      ),
      block(
        "Chamados abertos",
        "ticket",
        [],
        "Fornecedor e número de protocolo."
      ),
      block(
        "Pendências",
        "issue",
        [],
        "Pendências abertas do relatório anterior entram automaticamente."
      ),
      block("Observações gerais", "text", []),
    ],
  };
}

function asNum(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const n = Number(value.replace(",", "."));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function isBlockKind(value: unknown): value is BlockKind {
  return typeof value === "string" && (BLOCK_KINDS as readonly string[]).includes(value);
}

export function parseTemplate(raw: unknown): SupervisionTemplate {
  const fallback = defaultSupervisionTemplate();
  if (!raw || typeof raw !== "object") return fallback;
  const obj = raw as Record<string, unknown>;
  const hour = Number(obj.deadlineHour);
  const blocksRaw = Array.isArray(obj.blocks) ? obj.blocks : [];
  const blocks: TemplateBlock[] = [];
  for (const b of blocksRaw) {
    if (!b || typeof b !== "object") continue;
    const row = b as Record<string, unknown>;
    if (!isBlockKind(row.kind)) continue;
    const title = typeof row.title === "string" ? row.title.trim() : "";
    if (!title) continue;
    const items: TemplateItem[] = [];
    if (Array.isArray(row.items)) {
      for (const it of row.items) {
        if (!it || typeof it !== "object") continue;
        const itemRow = it as Record<string, unknown>;
        const name = typeof itemRow.name === "string" ? itemRow.name.trim() : "";
        if (!name) continue;
        items.push({
          id:
            typeof itemRow.id === "string" && itemRow.id
              ? itemRow.id
              : newSupervisionId(),
          name,
          unit: typeof itemRow.unit === "string" ? itemRow.unit : "",
          cloroMin: asNum(itemRow.cloroMin),
          cloroMax: asNum(itemRow.cloroMax),
          phMin: asNum(itemRow.phMin),
          phMax: asNum(itemRow.phMax),
          tempMin: asNum(itemRow.tempMin),
          tempMax: asNum(itemRow.tempMax),
          variationPct: asNum(itemRow.variationPct),
        });
      }
    }
    blocks.push({
      id: typeof row.id === "string" && row.id ? row.id : newSupervisionId(),
      title,
      kind: row.kind,
      hint: typeof row.hint === "string" ? row.hint : "",
      items,
    });
  }
  return {
    deadlineHour: hour >= 0 && hour <= 23 ? hour : 20,
    blocks: blocks.length ? blocks : fallback.blocks,
  };
}

export function emptyAnswerKey(block: TemplateBlock, item?: TemplateItem): string {
  if (item) return item.id;
  return block.id;
}
