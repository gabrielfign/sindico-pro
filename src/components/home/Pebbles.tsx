/**
 * Pedrinhas da tela Hoje — gamificação leve da proposta (metáfora
 * visual, sem pontos/ranking): cada pedrinha é uma demanda concluída
 * hoje. Cheias em verde-sálvia, vazias em areia. Dados reais
 * (ver /api/me/feed → dayProgress.doneToday).
 */
const TOTAL = 10;

export default function Pebbles({ doneToday }: { doneToday: number }) {
  const filled = Math.max(0, Math.min(TOTAL, doneToday));

  return (
    <div>
      <p className="text-xs font-semibold text-ink">
        Suas pedrinhas de hoje — {filled} de {TOTAL} no lugar
      </p>
      <div
        className="flex items-center gap-1.5 mt-2"
        role="img"
        aria-label={`${filled} de ${TOTAL} pedrinhas preenchidas hoje`}
      >
        {Array.from({ length: TOTAL }).map((_, i) => (
          <span
            key={i}
            aria-hidden
            className={`w-4 h-4 rounded-full border transition-all duration-500 ease-brand ${
              i < filled
                ? "bg-sage border-sage"
                : "bg-sand/40 border-sand"
            }`}
          />
        ))}
      </div>
      <p className="text-[11px] text-text-soft mt-1.5">
        {filled === 0
          ? "Nenhuma pedrinha hoje ainda — conclua a primeira demanda do dia."
          : filled >= TOTAL
            ? "Dia completo. Tudo no lugar."
            : "Pouco a pouco, o dia toma forma."}
      </p>
    </div>
  );
}
