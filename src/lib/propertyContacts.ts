export const CONTACT_ROLES = [
  "PREPOSTO",
  "GERENTE_PREDIO",
  "SUPERVISOR",
  "PROPRIETARIO",
  "SINDICO",
  "ADMINISTRACAO",
  "SUPORTE",
  "JURIDICO",
] as const;

export type ContactRole = (typeof CONTACT_ROLES)[number];

export const CONTACT_ROLE_LABELS: Record<ContactRole, string> = {
  PREPOSTO: "Preposto",
  GERENTE_PREDIO: "Gerente do prédio",
  SUPERVISOR: "Supervisor",
  PROPRIETARIO: "Proprietário",
  SINDICO: "Síndico",
  ADMINISTRACAO: "Administração",
  SUPORTE: "Suporte",
  JURIDICO: "Jurídico",
};

/** Papéis antigos ainda podem existir no banco. */
const ROLE_ALIASES: Record<string, ContactRole> = {
  GESTOR: "PREPOSTO",
  OUTRO: "PREPOSTO",
};

export function normalizeContactRole(value: unknown): ContactRole {
  const raw = typeof value === "string" ? value.trim().toUpperCase() : "";
  if ((CONTACT_ROLES as readonly string[]).includes(raw)) {
    return raw as ContactRole;
  }
  if (raw in ROLE_ALIASES) return ROLE_ALIASES[raw];
  return "PREPOSTO";
}

export function normalizeContactEmail(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().toLowerCase();
}

export function isValidContactEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function contactRoleLabel(role: string | null | undefined): string {
  const normalized = normalizeContactRole(role);
  return CONTACT_ROLE_LABELS[normalized] || role || "Gestor";
}
