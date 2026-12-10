"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { DemandItem } from "@/components/DemandList";
import ReportDemandPanel, {
  parseCompletionMedia,
  type ReportDemand,
} from "@/components/ReportDemandPanel";
import {
  BOARD_COLUMNS,
  DONE_BOARD_DAYS,
  STATUS_CONFIG,
  type BoardColumnId,
  formatRelativeDue,
  getBoardColumn,
  getDemandStatus,
  isCompletedWithinDays,
  sortByUrgency,
  topicForDemand,
} from "@/lib/demand";
import { formatDateBR } from "@/lib/formatDate";

const DONE_PREVIEW_COUNT = 8;
const DRAG_MIME = "application/x-brand-demand";

interface PendingMove {
  itemId: string;
  fromColumn: BoardColumnId;
  toColumn: BoardColumnId;
}

interface Props {
  items: DemandItem[];
  /** Abre o relatório de origem (tela de edição) com a demanda em foco. */
  onOpenSource?: (activityId: string, demandId: string) => void;
  /** Atualiza o item no estado pai após salvar no modal de arraste. */
  onDemandChanged?: (item: DemandItem) => void;
  /** Destaca a coluna (ex.: clique no resumo acima). */
  focusColumn?: BoardColumnId | null;
  /** Incrementa a cada clique para reativar o highlight na mesma coluna. */
  focusNonce?: number;
}

export default function DemandBoard({
  items,
  onOpenSource,
  onDemandChanged,
  focusColumn = null,
  focusNonce = 0,
}: Props) {
  const [showAllDone, setShowAllDone] = useState(false);
  const [highlight, setHighlight] = useState<BoardColumnId | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<BoardColumnId | null>(
    null
  );
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);

  useEffect(() => {
    if (!focusColumn || focusNonce === 0) return;
    setHighlight(focusColumn);
    const t = window.setTimeout(() => setHighlight(null), 1800);
    return () => window.clearTimeout(t);
  }, [focusColumn, focusNonce]);

  const grouped = useMemo(() => {
    const todo: DemandItem[] = [];
    const doing: DemandItem[] = [];
    const done: DemandItem[] = [];
    for (const item of items) {
      // Optimistic: card “estaciona” na coluna-alvo enquanto o modal está aberto.
      if (pendingMove && item.id === pendingMove.itemId) {
        if (pendingMove.toColumn === "todo") todo.push(item);
        else if (pendingMove.toColumn === "doing") doing.push(item);
        else done.push(item);
        continue;
      }
      const status = getDemandStatus(item);
      if (status === "DONE") {
        if (isCompletedWithinDays(item.completedAt, DONE_BOARD_DAYS)) {
          done.push(item);
        }
      } else if (status === "OVERDUE") todo.push(item);
      else if (status === "DUE_SOON" || status === "ON_TRACK")
        doing.push(item);
    }
    done.sort(
      (a, b) =>
        new Date(b.completedAt || 0).getTime() -
        new Date(a.completedAt || 0).getTime()
    );
    return { todo: sortByUrgency(todo), doing: sortByUrgency(doing), done };
  }, [items, pendingMove]);

  const pendingItem = useMemo(
    () =>
      pendingMove
        ? items.find((i) => i.id === pendingMove.itemId) ?? null
        : null,
    [items, pendingMove]
  );

  const isEmpty =
    grouped.todo.length === 0 &&
    grouped.doing.length === 0 &&
    grouped.done.length === 0;

  const clearPendingMove = () => setPendingMove(null);

  const handleBoardSave = (updated: ReportDemand) => {
    const base = items.find((i) => i.id === updated.id);
    if (base && onDemandChanged) {
      onDemandChanged({ ...base, ...updated });
    }
    clearPendingMove();
  };

  // Todos os hooks antes de qualquer return (regra dos hooks).
  const visibleDone = useMemo(() => {
    if (showAllDone) return grouped.done;
    const preview = grouped.done.slice(0, DONE_PREVIEW_COUNT);
    if (
      pendingMove?.toColumn === "done" &&
      !preview.some((i) => i.id === pendingMove.itemId)
    ) {
      const pending = grouped.done.find((i) => i.id === pendingMove.itemId);
      if (pending) return [...preview, pending];
    }
    return preview;
  }, [grouped.done, showAllDone, pendingMove]);

  if (isEmpty) {
    return (
      <div className="bg-white border border-bg-soft rounded-2xl shadow-card p-10 text-center">
        <p className="text-sm text-text-soft">
          Tudo sob controle. Nenhuma demanda com prazo registrada ainda.
        </p>
        <p className="text-xs text-text-muted mt-1">
          As demandas criadas nos relatórios aparecem aqui automaticamente.
        </p>
      </div>
    );
  }

  return (
    <>
      <p className="sr-only" id="demand-board-dnd-hint">
        Arraste um card para outra coluna para ajustar o prazo ou concluir a
        demanda. Soltar na mesma coluna não faz nada.
      </p>
      <div
        className="flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4 md:mx-0 md:px-0 md:grid md:grid-cols-3 md:overflow-visible md:pb-0"
        role="list"
        aria-label="Board de demandas"
        aria-describedby="demand-board-dnd-hint"
      >
        {BOARD_COLUMNS.map((col) => {
          const bucket =
            col.id === "todo"
              ? grouped.todo
              : col.id === "doing"
              ? grouped.doing
              : visibleDone;
          const total =
            col.id === "done" ? grouped.done.length : bucket.length;
          const isFocused = highlight === col.id;
          const isDropTarget = dragOverColumn === col.id;

          return (
            <div
              key={col.id}
              id={`demand-col-${col.id}`}
              data-column={col.id}
              onDragOver={(e) => {
                if (!draggingId) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                if (dragOverColumn !== col.id) setDragOverColumn(col.id);
              }}
              onDragLeave={(e) => {
                const related = e.relatedTarget as Node | null;
                if (related && e.currentTarget.contains(related)) return;
                setDragOverColumn((cur) => (cur === col.id ? null : cur));
              }}
              onDrop={(e) => {
                e.preventDefault();
                setDragOverColumn(null);
                const raw =
                  e.dataTransfer.getData(DRAG_MIME) ||
                  e.dataTransfer.getData("text/plain");
                const itemId = raw.trim();
                if (!itemId) return;

                const item = items.find((i) => i.id === itemId);
                if (!item) return;

                const from = getBoardColumn(item);
                if (!from) return;
                if (from === col.id) {
                  setDraggingId(null);
                  return;
                }

                setPendingMove({
                  itemId,
                  fromColumn: from,
                  toColumn: col.id,
                });
                setDraggingId(null);
              }}
              className={`snap-start shrink-0 w-[82%] sm:w-[60%] md:w-auto bg-bg-soft/60 border rounded-2xl p-3 flex flex-col transition-all duration-300 ease-brand ${
                isDropTarget
                  ? "border-brand-400 shadow-lg ring-2 ring-brand-400/40 bg-brand-50/40 scale-[1.01]"
                  : isFocused
                  ? "border-brand-400 shadow-lg ring-2 ring-brand-400/30 scale-[1.01]"
                  : "border-bg-soft"
              }`}
              aria-label={`${col.label}${
                isDropTarget ? " — soltar aqui" : ""
              }`}
            >
              <div className="px-1.5 pt-1 pb-3">
                <div className="flex items-center gap-2">
                  <span
                    aria-hidden
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ background: col.color }}
                  />
                  <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-graphite">
                    {col.label}
                  </span>
                  <span
                    className="text-[11px] tabular-nums font-bold px-1.5 py-0.5 rounded-full"
                    style={{ background: `${col.color}18`, color: col.color }}
                  >
                    {total}
                  </span>
                </div>
                {col.hint && (
                  <p className="mt-1 text-[10px] text-text-muted leading-snug">
                    {col.hint}
                  </p>
                )}
                {isDropTarget && (
                  <p className="mt-1.5 text-[10px] font-semibold text-brand-700">
                    Solte para ajustar
                  </p>
                )}
              </div>

              {bucket.length === 0 ? (
                <div
                  className={`border border-dashed rounded-xl py-8 text-center text-xs italic transition-all duration-300 ease-brand ${
                    isDropTarget
                      ? "border-brand-300 bg-brand-50/60 text-brand-700"
                      : "border-bg-soft bg-white/50 text-text-muted"
                  }`}
                >
                  {isDropTarget
                    ? "Solte o card aqui"
                    : col.id === "todo"
                    ? "Nada vencido 👏"
                    : col.id === "doing"
                    ? "Tudo sob controle — nenhuma demanda no prazo"
                    : "Nenhuma conclusão nos últimos 30 dias"}
                </div>
              ) : (
                <ul className="space-y-2.5 md:max-h-[560px] md:overflow-y-auto md:pr-1">
                  {bucket.map((item) => (
                    <BoardCard
                      key={item.id}
                      item={item}
                      columnId={col.id}
                      isDragging={draggingId === item.id}
                      isPendingHere={
                        pendingMove?.itemId === item.id &&
                        pendingMove.toColumn === col.id
                      }
                      onOpenSource={onOpenSource}
                      onDragStart={(id) => setDraggingId(id)}
                      onDragEnd={() => {
                        setDraggingId(null);
                        setDragOverColumn(null);
                      }}
                    />
                  ))}
                </ul>
              )}

              {col.id === "done" && grouped.done.length > DONE_PREVIEW_COUNT && (
                <button
                  type="button"
                  onClick={() => setShowAllDone((v) => !v)}
                  className="mt-2.5 text-xs font-semibold text-brand-600 hover:text-brand-700 py-1.5 rounded-lg hover:bg-white transition-all duration-200 ease-out"
                >
                  {showAllDone
                    ? "Mostrar menos"
                    : `Ver todas (${grouped.done.length})`}
                </button>
              )}
            </div>
          );
        })}
      </div>

      {pendingMove && pendingItem && (
        <BoardMoveModal
          item={pendingItem}
          targetColumn={pendingMove.toColumn}
          onCancel={clearPendingMove}
          onSaved={handleBoardSave}
        />
      )}
    </>
  );
}

function BoardMoveModal({
  item,
  targetColumn,
  onCancel,
  onSaved,
}: {
  item: DemandItem;
  targetColumn: BoardColumnId;
  onCancel: () => void;
  onSaved: (item: ReportDemand) => void;
}) {
  const titleId = "board-move-title";
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  const targetLabel =
    BOARD_COLUMNS.find((c) => c.id === targetColumn)?.label ?? targetColumn;

  const reportItem: ReportDemand = {
    id: item.id,
    groupName: item.groupName,
    category: item.category,
    description: item.description,
    dueDate: item.dueDate,
    completedAt: item.completedAt,
    completionNote: item.completionNote,
    completionMedia: item.completionMedia,
    completedBy: item.completedBy,
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        type="button"
        className="absolute inset-0 bg-navy/40 backdrop-blur-[2px]"
        aria-label="Cancelar e devolver o card"
        onClick={onCancel}
      />
      <div
        ref={panelRef}
        tabIndex={-1}
        className="relative w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-card border border-bg-soft max-h-[min(92vh,640px)] flex flex-col overflow-hidden focus:outline-none"
      >
        <div className="shrink-0 flex items-start justify-between gap-3 px-4 pt-4 pb-3 sm:px-5 border-b border-bg-soft">
          <div className="min-w-0">
            <p className="text-[11px] font-semibold tracking-[0.18em] uppercase text-brand-600">
              Mover demanda
            </p>
            <h2
              id={titleId}
              className="text-lg font-bold text-navy tracking-tight mt-0.5"
            >
              Ajustar para “{targetLabel}”
            </h2>
            <p className="text-[11px] text-text-soft mt-0.5">
              Cancelar devolve o card à coluna original.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="text-text-soft hover:text-navy text-sm font-semibold shrink-0 pt-0.5"
          >
            Fechar
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          <ReportDemandPanel
            items={[reportItem]}
            focusId={item.id}
            boardMove={{ targetColumn }}
            onCancelBoardMove={onCancel}
            onChanged={onSaved}
          />
        </div>
      </div>
    </div>
  );
}

function BoardCard({
  item,
  columnId,
  isDragging,
  isPendingHere,
  onOpenSource,
  onDragStart,
  onDragEnd,
}: {
  item: DemandItem;
  columnId: BoardColumnId;
  isDragging: boolean;
  isPendingHere: boolean;
  onOpenSource?: (activityId: string, demandId: string) => void;
  onDragStart: (id: string) => void;
  onDragEnd: () => void;
}) {
  const status = getDemandStatus(item);
  const cfg = STATUS_CONFIG[status];
  const topic = topicForDemand(item.groupName);
  const done = status === "DONE";
  const evidence = parseCompletionMedia(
    (item as DemandItem & { completionMedia?: string | null }).completionMedia
  );

  return (
    <li
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_MIME, String(item.id));
        e.dataTransfer.setData("text/plain", String(item.id));
        e.dataTransfer.effectAllowed = "move";
        onDragStart(item.id);
      }}
      onDragEnd={onDragEnd}
      aria-grabbed={isDragging}
      aria-roledescription="Card arrastável"
      aria-label={`${item.category}. Arraste para outra coluna para ajustar prazo ou concluir.`}
      className={`rounded-xl border shadow-card p-3.5 transition-all duration-300 ease-brand cursor-grab active:cursor-grabbing touch-manipulation ${
        isDragging
          ? "opacity-40 scale-[0.98] shadow-none"
          : isPendingHere
          ? "ring-2 ring-brand-400/40 border-brand-300"
          : "hover:shadow-card-lg"
      } ${done ? "bg-white/70 border-bg-soft" : "bg-white"}`}
      style={done || isPendingHere ? undefined : { borderColor: `${cfg.color}33` }}
    >
      <div className="flex items-start gap-2">
        <span
          className="mt-0.5 text-text-muted/70 shrink-0 select-none"
          aria-hidden
          title="Arrastar"
        >
          <svg
            className="w-3.5 h-3.5"
            viewBox="0 0 16 16"
            fill="currentColor"
          >
            <circle cx="5" cy="4" r="1.2" />
            <circle cx="11" cy="4" r="1.2" />
            <circle cx="5" cy="8" r="1.2" />
            <circle cx="11" cy="8" r="1.2" />
            <circle cx="5" cy="12" r="1.2" />
            <circle cx="11" cy="12" r="1.2" />
          </svg>
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ring-1 ${cfg.bgClass} ${cfg.textClass} ${cfg.ringClass}`}
            >
              {cfg.label}
            </span>
            {item.dueDate && !done && (
              <span className={`text-[11px] font-semibold ${cfg.textClass}`}>
                {formatDateBR(item.dueDate)}
                <span className="text-text-muted font-normal">
                  {" "}
                  · {formatRelativeDue(item.dueDate)}
                </span>
              </span>
            )}
            {done && item.completedAt && (
              <span className="text-[11px] text-moss font-semibold">
                ✓ {formatDateBR(item.completedAt)}
              </span>
            )}
            {isPendingHere && (
              <span className="text-[10px] font-semibold text-brand-700 bg-brand-50 px-1.5 py-0.5 rounded-md">
                Aguardando confirmação
              </span>
            )}
          </div>

          {topic && (
            <span
              className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider mt-2"
              style={{ color: topic.color }}
              title={topic.label}
            >
              <svg
                className="w-3 h-3"
                viewBox="0 0 24 24"
                fill="none"
                stroke={topic.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={topic.iconPath} />
              </svg>
              {topic.label}
            </span>
          )}

          <p
            className={`text-sm font-bold mt-0.5 ${
              done ? "text-text-soft" : "text-text"
            }`}
          >
            {item.category}
          </p>

          {item.description && (
            <p className="text-xs text-text-soft mt-1 leading-relaxed line-clamp-3">
              {item.description}
            </p>
          )}

          {done && item.completionNote && (
            <p className="text-[11px] text-text-muted mt-1.5 line-clamp-2 italic">
              “{item.completionNote}”
            </p>
          )}
          {done && evidence.length > 0 && (
            <p className="text-[10px] text-text-muted mt-1">
              {evidence.length} evidência{evidence.length > 1 ? "s" : ""} anexada
              {evidence.length > 1 ? "s" : ""}
            </p>
          )}

          {item.source && (
            <button
              type="button"
              onClick={() => onOpenSource?.(item.source!.activityId, item.id)}
              onMouseDown={(e) => e.stopPropagation()}
              className="mt-2.5 w-full text-left border-t border-bg-soft pt-2.5 group"
            >
              <span className="flex items-center gap-1.5 text-[11px] font-semibold text-brand-700 group-hover:text-brand-800 transition-colors duration-200 ease-out">
                <svg
                  className="w-3.5 h-3.5 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                  />
                </svg>
                <span className="truncate">
                  Abrir relatório · {formatDateBR(item.source.date)}
                  {item.source.title ? ` — ${item.source.title}` : ""}
                </span>
              </span>
              <span className="block text-[10px] text-text-muted mt-0.5 pl-5">
                {done
                  ? "Ver justificativa e evidências"
                  : "Concluir ou editar neste relatório"}
              </span>
            </button>
          )}
        </div>
      </div>
      <span className="sr-only">Coluna atual: {columnId}</span>
    </li>
  );
}
