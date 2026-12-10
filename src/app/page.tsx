import Link from "next/link";

const FEATURES = [
  {
    icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
    title: "Relatórios de Vistoria",
    desc: "Registre visitas completas com agenda, itens, fotos e score. Gere PDFs profissionais em um clique.",
  },
  {
    icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4",
    title: "Board de Demandas",
    desc: "Quadro Kanban com drag-and-drop. Vencidos, em andamento e concluídos — tudo visual e rastreável.",
  },
  {
    icon: "M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z",
    title: "IA por Voz",
    desc: "Dite seu relatório e a IA preenche automaticamente. Transcrição inteligente com contexto condominial.",
  },
  {
    icon: "M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z",
    title: "Supervisão Diária",
    desc: "Envie links para supervisores preencherem o checklist do dia. Alertas automáticos de atraso.",
  },
  {
    icon: "M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z",
    title: "Documentos e Contratos",
    desc: "Controle de validade, alertas de vencimento e índice completo. Nunca perca um contrato.",
  },
  {
    icon: "M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z",
    title: "Relatórios Inteligentes",
    desc: "Esforço, pendências e gerencial. Métricas por categoria, gráficos e export profissional.",
  },
];

const PRICING = [
  {
    name: "Starter",
    price: "197",
    period: "/mês",
    desc: "Para equipes pequenas",
    features: ["Até 5 usuários", "10 empreendimentos", "Relatórios e demandas", "Documentos e contratos", "Export PDF", "Links públicos"],
    cta: "Começar grátis",
    highlight: false,
  },
  {
    name: "Professional",
    price: "497",
    period: "/mês",
    desc: "Para operações completas",
    features: ["Até 15 usuários", "30 empreendimentos", "Tudo do Starter", "IA por voz e texto", "Supervisão diária", "App mobile", "Suporte prioritário"],
    cta: "Começar grátis",
    highlight: true,
  },
  {
    name: "Enterprise",
    price: "47",
    period: "/usuário/mês",
    desc: "Para grandes operações",
    features: ["Usuários ilimitados", "Empreendimentos ilimitados", "Tudo do Professional", "SSO (SAML/OIDC)", "API de integração", "White-label", "SLA 99.9%"],
    cta: "Falar com vendas",
    highlight: false,
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-bg">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white/80 backdrop-blur-md border-b border-bg-soft">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center">
              <span className="text-white font-bold text-sm">P</span>
            </div>
            <span className="font-bold text-navy text-lg tracking-tight">
              Parecer
            </span>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 border border-bg-soft text-graphite hover:border-brand-300 hover:text-brand-700 text-sm font-medium px-5 py-2 rounded-xl transition-all duration-300 ease-brand"
            >
              Entrar
            </Link>
            <Link
              href="/register"
              className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-2 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand"
            >
              Teste grátis
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="max-w-6xl mx-auto px-4 pt-20 pb-16 text-center">
        <div className="inline-flex items-center gap-2 bg-brand-50 text-brand-700 text-xs font-semibold tracking-[0.18em] uppercase px-4 py-1.5 rounded-full mb-6">
          7 dias grátis — sem cartão
        </div>
        <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-navy tracking-tight leading-tight max-w-4xl mx-auto">
          Gestão inteligente de{" "}
          <span className="text-brand-500">sindicância</span> e empreendimentos
        </h1>
        <p className="mt-6 text-lg text-text-soft max-w-2xl mx-auto leading-relaxed">
          Relatórios de vistoria, demandas com prazo, supervisão diária e IA por voz.
          Tudo o que sua equipe precisa para gestão predial profissional — em uma plataforma.
        </p>
        <p className="font-display italic text-lg text-text-soft mt-4">
          com mais calma — e a mesma força.
        </p>
        <div className="mt-10 flex flex-col sm:flex-row gap-4 justify-center">
          <Link
            href="/register"
            className="inline-flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-base font-semibold px-8 py-3.5 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand"
          >
            Começar grátis
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
          <a
            href="#features"
            className="inline-flex items-center justify-center gap-2 border border-bg-soft text-graphite hover:border-brand-300 hover:text-brand-700 text-base font-medium px-8 py-3.5 rounded-xl transition-all duration-300 ease-brand"
          >
            Ver funcionalidades
          </a>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <span className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
            Funcionalidades
          </span>
          <h2 className="text-3xl font-bold text-navy tracking-tight mt-2">
            Tudo para sua operação em um lugar
          </h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => (
            <div
              key={f.title}
              className="bg-white border border-bg-soft rounded-2xl p-6 shadow-card hover:shadow-lg hover:border-brand-200/60 transition-all duration-300 ease-brand"
            >
              <div className="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center mb-4">
                <svg className="w-5 h-5 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={f.icon} />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-navy mb-2">{f.title}</h3>
              <p className="text-sm text-text-soft leading-relaxed">{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="max-w-6xl mx-auto px-4 py-20">
        <div className="text-center mb-12">
          <span className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
            Planos
          </span>
          <h2 className="text-3xl font-bold text-navy tracking-tight mt-2">
            Preço justo para cada operação
          </h2>
          <p className="text-text-soft mt-3">
            Todos os planos incluem 7 dias grátis. Cancele quando quiser.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {PRICING.map((p) => (
            <div
              key={p.name}
              className={`bg-white rounded-2xl p-8 transition-all duration-300 ease-brand ${
                p.highlight
                  ? "border-2 border-brand-400 shadow-lg ring-1 ring-brand-200/50"
                  : "border border-bg-soft shadow-card"
              }`}
            >
              {p.highlight && (
                <div className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-3">
                  Mais popular
                </div>
              )}
              <h3 className="text-lg font-bold text-navy">{p.name}</h3>
              <p className="text-sm text-text-soft mt-1">{p.desc}</p>
              <div className="mt-4 flex items-baseline gap-1">
                <span className="text-xs text-text-soft">R$</span>
                <span className="text-4xl font-bold text-navy tabular-nums">{p.price}</span>
                <span className="text-sm text-text-soft">{p.period}</span>
              </div>
              <Link
                href="/register"
                className={`mt-6 w-full inline-flex items-center justify-center text-sm font-semibold py-3 rounded-xl transition-all duration-300 ease-brand ${
                  p.highlight
                    ? "bg-brand-500 hover:bg-brand-600 text-white shadow-brand hover:-translate-y-0.5"
                    : "border border-bg-soft text-graphite hover:border-brand-300 hover:text-brand-700"
                }`}
              >
                {p.cta}
              </Link>
              <ul className="mt-6 space-y-3">
                {p.features.map((f) => (
                  <li key={f} className="flex items-start gap-2 text-sm text-text">
                    <svg className="w-4 h-4 text-brand-500 mt-0.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    {f}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <section className="max-w-4xl mx-auto px-4 py-20 text-center">
        <h2 className="text-3xl font-bold text-navy tracking-tight">
          Pronto para modernizar sua sindicância?
        </h2>
        <p className="mt-4 text-text-soft text-lg">
          Comece agora com 7 dias grátis. Sem cartão de crédito, sem compromisso.
        </p>
        <Link
          href="/register"
          className="mt-8 inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-base font-semibold px-10 py-4 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand"
        >
          Criar conta grátis
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
          </svg>
        </Link>
      </section>

      {/* Footer */}
      <footer className="border-t border-bg-soft bg-white">
        <div className="max-w-6xl mx-auto px-4 py-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-brand-500 flex items-center justify-center">
              <span className="text-white font-bold text-[10px]">P</span>
            </div>
            <span className="text-sm font-semibold text-navy">Parecer</span>
          </div>
          <p className="text-xs text-text-soft">
            &copy; {new Date().getFullYear()} Parecer. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
