import BrandMark from "@/components/BrandMark";
import { BRAND } from "@/lib/brand";

/**
 * Página pública quando o link de relatório expirou ou não existe.
 * Tom leve, sem font-serif em títulos.
 */
export default function ShareLinkExpired({
  reason = "expired",
}: {
  reason?: "expired" | "not_found";
}) {
  const title =
    reason === "not_found"
      ? "Link não encontrado"
      : "Este relatório já encerrou a visita";

  const body =
    reason === "not_found"
      ? "Esse endereço não corresponde a nenhum relatório compartilhado. Peça um novo link a quem te enviou."
      : "O link público vale por 5 dias e este já passou do prazo — ou foi substituído. Peça um novo compartilhamento a quem te enviou.";

  return (
    <div className="min-h-screen bg-bg relative overflow-hidden">

      <main className="relative mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-8"><BrandMark size="lg" /></div>

        <p className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
          Sindico Pro
        </p>
        <h1 className="mt-2 text-2xl font-bold text-navy tracking-tight sm:text-3xl">
          {title}
        </h1>
        <p className="mt-4 text-sm text-text-soft leading-relaxed">{body}</p>

        <div className="mt-8 rounded-2xl border border-brand-200/60 bg-white/80 px-5 py-4 shadow-card backdrop-blur-sm">
          <p className="text-sm text-graphite">
            Enquanto isso, conheça o Sindico Pro — gestão inteligente do empreendimento.
          </p>
        </div>

        <div className="mt-8">
          <a href={BRAND.site} rel="noopener noreferrer" target="_blank" className="inline-block bg-brand-600 hover:bg-brand-700 text-white font-semibold px-5 py-2.5 rounded-xl transition-colors">
              Conheça o nosso site
            </a>
        </div>

        <p className="mt-10 text-[11px] text-text-soft">
          {BRAND.siteLabel} · compartilhamento seguro de relatórios
        </p>
      </main>
    </div>
  );
}
