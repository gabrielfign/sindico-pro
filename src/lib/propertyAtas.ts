export const ATA_MEETING_TYPES = [
  "Assembleia",
  "Conselho",
  "Condômino",
  "Fornecedor",
  "Outra",
] as const;

export type AtaMeetingType = (typeof ATA_MEETING_TYPES)[number];

export function normalizeAtaMeetingType(raw: unknown): AtaMeetingType {
  const s = String(raw || "").trim();
  if ((ATA_MEETING_TYPES as readonly string[]).includes(s)) {
    return s as AtaMeetingType;
  }
  return "Outra";
}
