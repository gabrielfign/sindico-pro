/**
 * Anel do dia (tela Hoje) — % das demandas com prazo já concluídas.
 * Cor estrutural petróleo-ardósia, trilha em areia. Dados reais
 * (ver /api/me/feed → dayProgress).
 */
export default function DayRing({
  percent,
  done,
  pending,
}: {
  percent: number;
  done: number;
  pending: number;
}) {
  const size = 120;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(100, percent)) / 100;

  return (
    <div
      className="flex flex-col items-center gap-1"
      role="img"
      aria-label={`${percent}% das demandas com prazo já concluídas (${done} de ${done + pending})`}
    >
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#E7DCC3"
            strokeWidth={stroke}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="#24333D"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${filled * c} ${c}`}
            className="transition-all duration-500 ease-brand"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-2xl font-bold tabular-nums text-ink leading-none">
            {percent}%
          </span>
          <span className="text-[10px] uppercase tracking-[0.12em] font-semibold text-text-muted mt-1">
            do dia
          </span>
        </div>
      </div>
      <p className="text-[11px] text-text-soft text-center leading-tight">
        {done} de {done + pending} demandas com prazo concluídas
      </p>
    </div>
  );
}
