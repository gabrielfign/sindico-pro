/**
 * Marca Sindico Pro — única fonte da verdade.
 *
 * Paleta minimalista (D5): neutros (branco, cinzas slate/zinc) + UM único
 * acento contido, azul-marinho #16375E, para ações primárias. Sem dourado,
 * sem gradientes, sem enfeite. A troca de paleta é centralizada nos tokens
 * `brand-*` do tailwind.config.ts — basta trocar os valores lá.
 */

export const BRAND = {
  name: "Sindico Pro",
  shortName: "Sindico Pro",
  slogan: "Gestão Inteligente do Empreendimento",
  site: "https://sindicopro.com.br",
  siteLabel: "sindicopro.com.br",
  contactEmail: "contato@sindicopro.com.br",
  /** Remetente fixo dos e-mails transacionais (Resend, D2). */
  fromEmail: "noreply@sindicopro.com.br",
  /** Monograma exibido no quadrado da marca (Navbar, login, landing). */
  monogram: "SP",
  colors: {
    /** Acento único — ações primárias (botões, links, destaques). */
    accent: "#16375E",
    accentHover: "#122C4B",
    accentSoft: "#EEF2F7",
    /** Texto principal / navy de suporte. */
    ink: "#0F1E2E",
    /** Texto secundário. */
    inkSoft: "#4A5568",
    /** Fundo da aplicação. */
    background: "#FAFAF7",
    backgroundSoft: "#F2F4F0",
  },
} as const;

export const BRAND_NAME = BRAND.name;
export const BRAND_SITE = BRAND.site;
export const BRAND_CONTACT_EMAIL = BRAND.contactEmail;
