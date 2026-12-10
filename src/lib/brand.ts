/**
 * Marca Parecer — única fonte da verdade.
 *
 * Paleta petróleo-ardósia (proposta aprovada): creme #F6F2E9 de fundo,
 * estrutural #24333D, grafite #141F26 nos blocos de peso, texto tinta
 * musgo #2C332A; verde-sálvia SÓ como acento (pedrinhas, selo de feito).
 * A troca de paleta é centralizada nos tokens do tailwind.config.ts —
 * basta trocar os valores lá.
 */

export const BRAND = {
  name: "Parecer",
  shortName: "Parecer",
  /** Descritor da marca (o "síndico" fica aqui, não no nome). */
  descriptor: "gestão para síndicos profissionais",
  slogan: "gestão para síndicos profissionais",
  /** Frase central da identidade: "com mais calma — e a mesma força." */
  tagline: "com mais calma — e a mesma força.",
  signature:
    "Parecer — gestão para síndicos profissionais — com mais calma, e a mesma força.",
  site: "https://sindicopro.com.br",
  siteLabel: "sindicopro.com.br",
  contactEmail: "contato@sindicopro.com.br",
  /** Remetente fixo dos e-mails transacionais (Resend, D2). */
  fromEmail: "noreply@sindicopro.com.br",
  /** Monograma exibido no quadrado da marca (Navbar, login, landing). */
  monogram: "P",
  colors: {
    /** Acento único — ações primárias (botões, links, destaques). */
    accent: "#24333D",
    accentHover: "#1D292F",
    accentSoft: "#EDF1EE",
    /** Texto principal / grafite de suporte. */
    ink: "#2C332A",
    /** Texto secundário. */
    inkSoft: "#5C6656",
    /** Fundo da aplicação. */
    background: "#F6F2E9",
    backgroundSoft: "#EDE6D3",
  },
} as const;

export const BRAND_NAME = BRAND.name;
export const BRAND_SITE = BRAND.site;
export const BRAND_CONTACT_EMAIL = BRAND.contactEmail;
