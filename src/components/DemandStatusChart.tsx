"use client";

import {
  BOARD_COLUMNS,
  DUE_SOON_DAYS,
  STATUS_CONFIG,
  sharePercent,
  type BoardColumnId,
  type BoardSummary,
} from "@/lib/demand";

interface Props {
  summary: BoardSummary;
  onSelectColumn?: (column: BoardColumnId) => void;
}

/**
 * KPIs + barras (em andamento empilhada: prazo / vencendo 7d).
 * Mesmo gráfico na propriedade e no relatório de pendências.
 */
export default function DemandStatusChart({
  summary,
  onSelectColumn,
}: Props) {
  return (
    <BoardBarChart summary={summary} onSelectColumn={onSelectColumn} />
  );
}

function BoardBarChart({
  summary,
  onSelectColumn,
}: {
  summary: BoardSummary;
  onSelectColumn?: (column: BoardColumnId) => void;
}) {
  if (summary.total === 0) {
    return (
      <EmptyState message="Nada no board ainda. Demandas dos relatórios aparecem aqui." />
    );
  }

  const todoCol = BOARD_COLUMNS.find((c) => c.id === "todo")!;
  const doingCol = BOARD_COLUMNS.find((c) => c.id === "doing")!;
  const doneCol = BOARD_COLUMNS.find((c) => c.id === "done")!;

  const maxValue = Math.max(
    summary.overdue,
    summary.doing,
    summary.done,
    1
  );

  return (
    <div className="h-full flex flex-col gap-3.5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 shrink-0">
        <MiniStat
          label={todoCol.label}
          value={summary.overdue}
          percent={sharePercent(summary.overdue, summary.total)}
          accent={todoCol.color}
          highlight={summary.overdue > 0}
          onClick={() => onSelectColumn?.("todo")}
        />
        <MiniStat
          label={`Vencendo (${DUE_SOON_DAYS}d)`}
          value={summary.dueSoon}
          percent={sharePercent(summary.dueSoon, summary.total)}
          accent={STATUS_CONFIG.DUE_SOON.color}
          highlight={summary.dueSoon > 0}
          onClick={() => onSelectColumn?.("doing")}
        />
        <MiniStat
          label="Em prazo"
          value={summary.onTrack}
          percent={sharePercent(summary.onTrack, summary.total)}
          accent={doingCol.color}
          onClick={() => onSelectColumn?.("doing")}
        />
        <MiniStat
          label={doneCol.label}
          value={summary.done}
          percent={sharePercent(summary.done, summary.total)}
          accent={doneCol.color}
          onClick={() => onSelectColumn?.("done")}
        />
      </div>

      <div className="flex-1 min-h-[148px] flex flex-col">
        <DemandColumnChart
          summary={summary}
          maxValue={maxValue}
          onSelectColumn={onSelectColumn}
        />
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1.5 pt-0.5 shrink-0">
        <LegendDot
          color={STATUS_CONFIG.OVERDUE.color}
          label="Vencidos"
          value={summary.overdue}
          total={summary.total}
          onClick={() => onSelectColumn?.("todo")}
        />
        <LegendDot
          color={STATUS_CONFIG.ON_TRACK.color}
          label="Em prazo"
          value={summary.onTrack}
          total={summary.total}
          onClick={() => onSelectColumn?.("doing")}
        />
        <LegendDot
          color={STATUS_CONFIG.DUE_SOON.color}
          label={`Vencendo (${DUE_SOON_DAYS}d)`}
          value={summary.dueSoon}
          total={summary.total}
          onClick={() => onSelectColumn?.("doing")}
        />
        <LegendDot
          color={STATUS_CONFIG.DONE.color}
          label="Concluídos"
          value={summary.done}
          total={summary.total}
          onClick={() => onSelectColumn?.("done")}
        />
      </div>
    </div>
  );
}

function DemandColumnChart({
  summary,
  maxValue,
  onSelectColumn,
}: {
  summary: BoardSummary;
  maxValue: number;
  onSelectColumn?: (column: BoardColumnId) => void;
}) {
  const chartH = 112;
  const barMaxH = 84;

  const bars: {
    id: BoardColumnId;
    label: string;
    total: number;
    segments: { key: string; value: number; color: string }[];
  }[] = [
    {
      id: "todo",
      label: "Vencidos",
      total: summary.overdue,
      segments: [
        {
          key: "overdue",
          value: summary.overdue,
          color: STATUS_CONFIG.OVERDUE.color,
        },
      ],
    },
    {
      id: "doing",
      label: "Em andamento",
      total: summary.doing,
      segments: [
        // Base = em prazo; topo = vencendo (7d)
        {
          key: "onTrack",
          value: summary.onTrack,
          color: STATUS_CONFIG.ON_TRACK.color,
        },
        {
          key: "dueSoon",
          value: summary.dueSoon,
          color: STATUS_CONFIG.DUE_SOON.color,
        },
      ].filter((s) => s.value > 0),
    },
    {
      id: "done",
      label: "Concluídos",
      total: summary.done,
      segments: [
        {
          key: "done",
          value: summary.done,
          color: STATUS_CONFIG.DONE.color,
        },
      ],
    },
  ];

  return (
    <div
      className="w-full h-full rounded-xl border border-bg-soft bg-white/70 px-3 pt-3 pb-2 flex flex-col"
      aria-label="Distribuição das demandas no board"
    >
      <div
        className="flex-1 flex items-end justify-around gap-2.5 min-h-[112px]"
        style={{ minHeight: chartH }}
      >
        {bars.map((bar) => {
          const h =
            bar.total > 0
              ? Math.max(8, Math.round((bar.total / maxValue) * barMaxH))
              : 0;
          return (
            <button
              key={bar.id}
              type="button"
              onClick={() => onSelectColumn?.(bar.id)}
              className="flex-1 flex flex-col items-center justify-end gap-1.5 min-w-0 max-w-[3.5rem] group focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1 rounded-md"
              title={
                bar.id === "doing"
                  ? `Em andamento · ${summary.onTrack} em prazo · ${summary.dueSoon} vencendo (${DUE_SOON_DAYS}d)`
                  : `${bar.label} · ${bar.total}`
              }
            >
              <span className="text-[10px] font-bold tabular-nums leading-none text-navy">
                {bar.total}
              </span>
              {bar.total > 0 ? (
                <div
                  className="w-full max-w-[36px] flex flex-col-reverse overflow-hidden transition-all duration-500 ease-brand group-hover:brightness-110"
                  style={{ height: h }}
                >
                  {bar.segments.map((seg) => (
                    <div
                      key={seg.key}
                      className="w-full min-h-[2px]"
                      style={{
                        flex: seg.value,
                        background: `linear-gradient(180deg, ${seg.color}, ${seg.color}99)`,
                      }}
                    />
                  ))}
                </div>
              ) : (
                <div
                  className="w-full max-w-[36px] bg-bg-soft/80"
                  style={{ height: 4 }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div className="flex justify-around gap-2.5 mt-1.5 pt-1.5 border-t border-bg-soft shrink-0">
        {bars.map((bar) => (
          <button
            key={bar.id}
            type="button"
            onClick={() => onSelectColumn?.(bar.id)}
            className="flex-1 max-w-[3.5rem] text-[10px] font-semibold text-text-soft text-center truncate leading-tight hover:text-navy transition-colors duration-200 ease-out"
            title={bar.label}
          >
            {bar.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2.5 text-xs text-text-soft italic py-3">
      <span
        className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 bg-brand-50 text-brand-600 border border-brand-100"
        aria-hidden
      >
        ✓
      </span>
      <span>{message}</span>
    </div>
  );
}

function MiniStat({
  label,
  value,
  percent,
  accent,
  highlight = false,
  sublabel,
  onClick,
}: {
  label: string;
  value: number;
  percent?: number;
  accent: string;
  highlight?: boolean;
  sublabel?: string;
  onClick?: () => void;
}) {
  const className =
    "rounded-lg px-2 py-1.5 text-left border transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg w-full";
  const style = {
    background: highlight ? `${accent}12` : `${accent}0d`,
    borderColor: highlight ? `${accent}40` : `${accent}28`,
  };
  const body = (
    <>
      <p
        className="text-[9px] uppercase tracking-[0.12em] font-semibold leading-none truncate"
        style={{ color: accent }}
      >
        {label}
      </p>
      <p
        className="text-lg font-bold tabular-nums leading-none mt-1"
        style={{ color: accent }}
      >
        {value}
      </p>
      {percent != null ? (
        <p
          className="text-[10px] tabular-nums font-semibold leading-none mt-1"
          style={{ color: accent, opacity: 0.75 }}
        >
          {percent}%
        </p>
      ) : null}
      {sublabel ? (
        <p className="text-[9px] text-text-muted truncate mt-0.5">{sublabel}</p>
      ) : null}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`${className} hover:-translate-y-0.5`}
        style={style}
      >
        {body}
      </button>
    );
  }

  return (
    <div className={className} style={style}>
      {body}
    </div>
  );
}

function LegendDot({
  color,
  label,
  value,
  total,
  onClick,
}: {
  color: string;
  label: string;
  value: number;
  total: number;
  onClick?: () => void;
}) {
  const percent = sharePercent(value, total);
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-1.5 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-1"
    >
      <span
        className="w-2 h-2 rounded-sm shrink-0"
        style={{ background: value > 0 ? color : "#d1d5db" }}
      />
      <span className="text-[11px] text-text-soft">
        {label}{" "}
        <span className="tabular-nums text-text-muted">
          {percent.toFixed(0)}%
        </span>
      </span>
    </button>
  );
}
