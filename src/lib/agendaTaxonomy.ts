/**
 * Taxonomia compartilhada do checklist de relatório (F11 — agenda unificada).
 * Reunião é item especial em Gestão; subtipos ficam em meetingType no ActivityLog.
 */

export const AGENDA_TAXONOMY: Record<string, string[]> = {
  Operação: [
    "Manutenção",
    "Limpeza",
    "Segurança",
    "Jardinagem",
    "Portaria",
    "Brigada",
  ],
  Infraestrutura: [
    "Elétrica",
    "Hidráulica",
    "Elevadores",
    "Drenagem/ETE",
    "Fachada/Impermeabilização",
    "Obras",
  ],
  Administrativo: [
    "Contratos",
    "Financeiro",
    "Auditoria",
    "Documentação",
    "Fornecedores",
  ],
  Gestão: [
    "Reclamações",
    "Conselho",
    "Assembleias",
    "Comunicação",
    "Pendências/Próximos Passos",
    "Reunião",
  ],
};

/** Chave do item checklist que ativa modo reunião (Gestão → Reunião). */
export const REUNIAO_CHECKLIST_KEY = "Gestão::Reunião";

/** Subtipos na UI unificada (novo). */
export const MEETING_SUBTYPES = [
  "Conselho",
  "Assembleia",
  "Fornecedor",
  "Outro",
] as const;

/** Valores legados ainda legíveis no DB / exibição. */
export const LEGACY_MEETING_TYPES = ["Condômino"] as const;

export type MeetingSubtype = (typeof MEETING_SUBTYPES)[number];

const ALL_KNOWN_MEETING_TYPES = new Set<string>([
  ...MEETING_SUBTYPES,
  ...LEGACY_MEETING_TYPES,
]);

/** Normaliza subtipo para gravação na UI nova (Condômino → Outro). */
export function normalizeMeetingSubtype(value: string): string {
  const v = value.trim();
  if (v === "Condômino") return "Outro";
  if (MEETING_SUBTYPES.includes(v as MeetingSubtype)) return v;
  return "";
}

/** Exibição: mantém legado legível (ex. Condômino). */
export function displayMeetingType(value: string | null | undefined): string {
  return (value || "").trim();
}

export function isKnownMeetingType(value: string): boolean {
  return ALL_KNOWN_MEETING_TYPES.has(value.trim());
}

export function agendaItemKey(groupName: string, category: string): string {
  return `${groupName}::${category}`;
}
