"use client";

import { SessionUser } from "@/lib/authClient";
import BrandMark from "@/components/BrandMark";
import { BRAND } from "@/lib/brand";
import Avatar from "@/components/ui/Avatar";

interface ReportSignatureProps {
  /** Usuário que está exportando (já hidratado pelo cliente). */
  user: SessionUser | null;
  /** Rótulo curto do documento (ex.: "Relatório Gerencial Mensal"). */
  reportTitle: string;
  /** Subtítulo opcional (ex.: nome do empreendimento + competência). */
  reportSubtitle?: string;
  /** Data/hora de exportação (default = agora). */
  generatedAt?: Date;
  /** Variante visual — print mantém o layout mais sóbrio. */
  variant?: "screen" | "print";
}

function formatLongDateTime(date: Date): string {
  const datePart = new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  }).format(date);
  const timePart = new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
  return `${datePart} · ${timePart}`;
}

/**
 * Assinatura de rodapé/topo dos relatórios exportados:
 * - identifica o responsável pela exportação (nome, função, e-mail, telefone, foto)
 * - promove o sistema Sindico Pro
 *
 * Use ao fim de qualquer página imprimível.
 */
export default function ReportSignature({
  user,
  reportTitle,
  reportSubtitle,
  generatedAt,
  variant = "screen",
}: ReportSignatureProps) {
  const when = formatLongDateTime(generatedAt || new Date());
  const isPrint = variant === "print";

  const role = String(user?.currentOrgRole || "").toUpperCase();
  const fallbackJob = role === "ADMIN" || role === "OWNER" ? "Administrador" : "Colaborador Sindico Pro";

  return (
    <section
      aria-label="Responsável pela exportação"
      className={`mt-8 break-inside-avoid rounded-2xl border ${
        isPrint
          ? "border-gray-200 bg-white"
          : "border-bg-soft bg-white shadow-card"
      }`}
    >
      <div className="p-5 md:p-6 grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-5 md:gap-6 items-stretch">
        {/* Lado A — Quem exportou */}
        <div className="flex items-start gap-4 min-w-0">
          <Avatar
            name={user?.name}
            src={user?.avatarUrl}
            size="lg"
            ring={!isPrint}
            className="shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-700">
              Responsável pela exportação
            </p>
            <p className="text-base font-semibold text-navy mt-1 truncate">
              {user?.name || "Colaborador Sindico Pro"}
            </p>
            <p className="text-[12px] text-text-soft mt-0.5 truncate">
              {user?.jobTitle || fallbackJob}
            </p>

            <dl className="mt-3 space-y-1 text-[12px]">
              {user?.email && (
                <Row label="E-mail" value={user.email} />
              )}
              {user?.phone && <Row label="Telefone" value={user.phone} />}
              <Row label="Exportado em" value={when} />
            </dl>
          </div>
        </div>

        {/* Divisor vertical (desktop) / horizontal (mobile) */}
        <div className="hidden md:block w-px bg-bg-soft" />
        <div className="md:hidden h-px bg-bg-soft" />

        {/* Lado B — Sistema Sindico Pro */}
        <div className="flex items-start gap-4 min-w-0">
          <BrandMark />
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-700">
              Gerado pelo
            </p>
            <p className="text-base font-semibold text-navy mt-1">
              Sindico <span className="text-brand-600">Pro</span>
            </p>
            <p className="text-[12px] text-text-soft mt-0.5">
              {reportTitle}
              {reportSubtitle ? ` · ${reportSubtitle}` : ""}
            </p>
            <p className="text-[11px] text-text-muted mt-3 leading-relaxed">
              {BRAND.slogan}
              <br />
              <a
                href={BRAND.site}
                className="text-brand-700 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
              >
                {BRAND.siteLabel}
              </a>{" "}
              · {BRAND.contactEmail}
            </p>
          </div>
        </div>
      </div>

      {/* Selo final */}
      <div
        className={`border-t border-bg-soft px-5 md:px-6 py-3 text-[10px] uppercase tracking-[0.2em] font-semibold text-text-muted flex items-center justify-between gap-3 flex-wrap`}
      >
        <span>Documento gerado eletronicamente</span>
        <span className="text-brand-700">
          Sindico Pro · gestão inteligente do empreendimento
        </span>
      </div>
    </section>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-2">
      <dt className="text-[10px] font-bold uppercase tracking-wider text-text-muted shrink-0 w-20">
        {label}
      </dt>
      <dd className="text-text truncate">{value}</dd>
    </div>
  );
}
