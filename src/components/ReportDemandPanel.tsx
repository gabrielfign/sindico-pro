"use client";

import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/authClient";
import {
  boardMoveDeadlineHint,
  STATUS_CONFIG,
  formatRelativeDue,
  getDemandStatus,
  suggestDeadlineForColumn,
  topicForDemand,
  type BoardColumnId,
} from "@/lib/demand";
import { formatDateBR } from "@/lib/formatDate";
import BrDateInput from "@/components/BrDateInput";

export interface CompletionMediaFile {
  url: string;
  type: string;
  name: string;
}

export interface ReportDemand {
  id: string;
  groupName: string;
  category: string;
  description: string;
  dueDate: string | null;
  completedAt: string | null;
  completionNote: string | null;
  completionMedia?: string | null;
  completedBy: { id: string; name: string } | null;
}

/** Intenção de mover no board — pré-preenche / foca o fluxo de edição. */
export interface DemandBoardMoveIntent {
  targetColumn: BoardColumnId;
}

interface Props {
  items: ReportDemand[];
  focusId?: string | null;
  onChanged?: (item: ReportDemand) => void;
  /** Quando presente, o card focado abre já no fluxo de prazo/conclusão do board. */
  boardMove?: DemandBoardMoveIntent | null;
  onCancelBoardMove?: () => void;
}

export function parseCompletionMedia(
  raw: string | null | undefined
): CompletionMediaFile[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && typeof m.url === "string")
      .map((m) => ({
        url: String(m.url),
        type: typeof m.type === "string" ? m.type : "image",
        name: typeof m.name === "string" ? m.name : "anexo",
      }));
  } catch {
    return [];
  }
}

/** Painel de demandas do relatório (conclusão com texto amplo + anexos). */
export default function ReportDemandPanel({
  items,
  focusId,
  onChanged,
  boardMove = null,
  onCancelBoardMove,
}: Props) {
  const actionable = items.filter((i) => i.dueDate || i.completedAt);

  if (actionable.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-bg-soft bg-bg-soft/40 px-4 py-6 text-center text-sm text-text-muted">
        Nenhuma demanda com prazo neste relatório.
      </div>
    );
  }

  if (boardMove) {
    const item =
      actionable.find((i) => i.id === focusId) ?? actionable[0] ?? null;
    if (!item) return null;
    return (
      <DemandCompletionCard
        item={item}
        highlighted
        onChanged={onChanged}
        boardMove={boardMove}
        onCancelBoardMove={onCancelBoardMove}
      />
    );
  }

  return (
    <ul className="space-y-3">
      {actionable.map((item) => (
        <DemandCompletionCard
          key={item.id}
          item={item}
          highlighted={focusId === item.id}
          onChanged={onChanged}
        />
      ))}
    </ul>
  );
}

function DemandCompletionCard({
  item,
  highlighted,
  onChanged,
  boardMove,
  onCancelBoardMove,
}: {
  item: ReportDemand;
  highlighted: boolean;
  onChanged?: (item: ReportDemand) => void;
  boardMove?: DemandBoardMoveIntent | null;
  onCancelBoardMove?: () => void;
}) {
  const status = getDemandStatus(item);
  const cfg = STATUS_CONFIG[status];
  const topic = topicForDemand(item.groupName);
  const done = status === "DONE";
  const existingMedia = parseCompletionMedia(item.completionMedia);

  const isBoardMove = !!boardMove;
  const targetColumn = boardMove?.targetColumn;
  const suggestedDue =
    targetColumn && targetColumn !== "done"
      ? suggestDeadlineForColumn(targetColumn)
      : null;
  const movingToDone = targetColumn === "done";
  const needsReopenThenReschedule = isBoardMove && done && !movingToDone;

  const [open, setOpen] = useState(
    (highlighted && !done) || isBoardMove
  );
  const [note, setNote] = useState("");
  const [newDueDate, setNewDueDate] = useState(
    isBoardMove && suggestedDue ? suggestedDue : ""
  );
  const [wantNewDue, setWantNewDue] = useState(
    isBoardMove && !movingToDone
  );
  const [media, setMedia] = useState<CompletionMediaFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const dueInputRef = useRef<HTMLInputElement>(null);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const prazoSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isBoardMove || !open) return;
    const t = window.setTimeout(() => {
      if (movingToDone) {
        noteRef.current?.focus({ preventScroll: true });
      } else {
        dueInputRef.current?.focus({ preventScroll: true });
      }
    }, 80);
    return () => window.clearTimeout(t);
  }, [isBoardMove, open, movingToDone]);

  const resetForm = () => {
    setNote("");
    setNewDueDate("");
    setWantNewDue(false);
    setMedia([]);
    setError("");
  };

  const dismissBoardMove = () => {
    resetForm();
    setOpen(false);
    onCancelBoardMove?.();
  };

  // Upload do destino: POST /api/upload aceita UM arquivo por vez
  // (campo "file") e devolve { url, name, type }.
  const handleUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const uploaded: CompletionMediaFile[] = [];
      for (const f of Array.from(files)) {
        const form = new FormData();
        form.append("file", f);
        form.append("kind", f.type.startsWith("video/") ? "video" : "photo");
        const res = await apiFetch("/api/upload", {
          method: "POST",
          body: form,
        });
        if (!res.ok) {
          const j = await res.json().catch(() => ({}));
          setError(j.error || "Falha no upload.");
          return;
        }
        const data = await res.json();
        uploaded.push({
          url: data.url,
          type: data.type || "image",
          name: data.name || f.name,
        });
      }
      setMedia((prev) => [...prev, ...uploaded]);
    } catch {
      setError("Erro de conexão no upload.");
    } finally {
      setUploading(false);
    }
  };

  const handleComplete = async () => {
    setPending(true);
    setError("");
    try {
      const res = await apiFetch(`/api/agenda-items/${item.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ mode: "complete", note, media }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Erro ao concluir.");
        return;
      }
      const updated = (await res.json()) as ReportDemand;
      onChanged?.({ ...item, ...updated });
      setOpen(false);
      resetForm();
    } catch {
      setError("Erro de conexão.");
    } finally {
      setPending(false);
    }
  };

  const handleReschedule = async () => {
    if (!newDueDate) {
      setError("Informe o novo prazo.");
      return;
    }
    setPending(true);
    setError("");
    try {
      if (needsReopenThenReschedule) {
        const reopen = await apiFetch(`/api/agenda-items/${item.id}/complete`, {
          method: "DELETE",
        });
        if (!reopen.ok) {
          const j = await reopen.json().catch(() => ({}));
          setError(j.error || "Erro ao reabrir a demanda.");
          return;
        }
      }

      const res = await apiFetch(`/api/agenda-items/${item.id}/complete`, {
        method: "POST",
        body: JSON.stringify({
          mode: "reschedule",
          newDueDate,
          note,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Erro ao reagendar.");
        return;
      }
      const updated = (await res.json()) as ReportDemand;
      onChanged?.({
        ...item,
        ...updated,
        completedAt: null,
        completionNote: null,
        completionMedia: null,
        completedBy: null,
      });
      setOpen(false);
      resetForm();
    } catch {
      setError("Erro de conexão.");
    } finally {
      setPending(false);
    }
  };

  const handleReopen = async () => {
    setPending(true);
    setError("");
    try {
      const res = await apiFetch(`/api/agenda-items/${item.id}/complete`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Erro ao reabrir.");
        return;
      }
      const updated = (await res.json()) as ReportDemand;
      onChanged?.({ ...item, ...updated });
      setOpen(true);
    } catch {
      setError("Erro de conexão.");
    } finally {
      setPending(false);
    }
  };

  const columnHint =
    isBoardMove && targetColumn ? boardMoveDeadlineHint(targetColumn) : null;

  const actionButtons = (
    <>
      {wantNewDue || (isBoardMove && !movingToDone) ? (
        <button
          type="button"
          onClick={handleReschedule}
          disabled={pending || !newDueDate}
          className="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-brand transition-all duration-300 ease-brand disabled:opacity-50"
        >
          {pending ? "Salvando…" : "Salvar novo prazo"}
        </button>
      ) : (
        <button
          type="button"
          onClick={handleComplete}
          disabled={pending || uploading}
          className="inline-flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-all duration-300 ease-brand disabled:opacity-50"
        >
          {pending ? "Concluindo…" : "Confirmar conclusão"}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          if (isBoardMove) {
            dismissBoardMove();
          } else {
            setOpen(false);
            resetForm();
          }
        }}
        disabled={pending}
        className="text-xs font-medium text-text-muted hover:text-graphite px-2.5 py-2 rounded-lg transition-all duration-200 ease-out"
      >
        Cancelar
      </button>
    </>
  );

  if (isBoardMove) {
    return (
      <div
        id={`demand-${item.id}`}
        className="flex flex-col flex-1 min-h-0 h-full"
      >
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-3 sm:px-5 space-y-2.5">
          <div className="rounded-xl border border-bg-soft bg-bg-soft/40 px-3 py-2.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ring-1 ${cfg.bgClass} ${cfg.textClass} ${cfg.ringClass}`}
              >
                {cfg.label}
              </span>
              {topic && (
                <span
                  className="text-[10px] font-semibold uppercase tracking-wider"
                  style={{ color: topic.color }}
                >
                  {topic.label}
                </span>
              )}
              {item.dueDate && !done && (
                <span className={`text-[11px] font-semibold ${cfg.textClass}`}>
                  Prazo {formatDateBR(item.dueDate)}
                </span>
              )}
              {done && item.completedAt && (
                <span className="text-[11px] font-semibold text-teal-700">
                  Concluída {formatDateBR(item.completedAt)}
                </span>
              )}
            </div>
            <p className="text-sm font-bold text-text mt-1 truncate">
              {item.category}
            </p>
            {item.description && (
              <p className="text-xs text-text-soft mt-0.5 leading-snug line-clamp-2">
                {item.description}
              </p>
            )}
          </div>

          {error && <p className="text-xs text-critical">{error}</p>}

          {columnHint && (
            <p className="text-[11px] text-brand-700 bg-brand-50 border border-brand-200/70 rounded-lg px-2.5 py-1.5 leading-snug">
              {columnHint}
            </p>
          )}

          {!movingToDone && (
            <div
              ref={prazoSectionRef}
              className="rounded-xl border border-brand-300 bg-brand-50/50 px-3 py-2"
            >
              <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                <label
                  htmlFor={`demand-due-${item.id}`}
                  className="text-xs font-semibold text-graphite shrink-0"
                >
                  Novo prazo
                </label>
                <BrDateInput
                  id={`demand-due-${item.id}`}
                  ref={dueInputRef}
                  value={newDueDate}
                  onChange={(iso) => {
                    setWantNewDue(true);
                    setNewDueDate(iso);
                  }}
                  className="w-full sm:w-40 px-3 py-1.5 border border-bg-soft rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor={`demand-note-${item.id}`}
              className="block text-xs font-semibold text-graphite mb-1"
            >
              {movingToDone ? "Conclusão" : "Justificativa"}{" "}
              <span className="font-normal text-text-muted">
                {movingToDone
                  ? "(o que foi feito)"
                  : "(motivo do novo prazo)"}
              </span>
            </label>
            <textarea
              id={`demand-note-${item.id}`}
              ref={noteRef}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={3}
              placeholder={
                movingToDone
                  ? "Descreva o que foi feito, fornecedor, valores…"
                  : "Motivo do reagendamento ou contexto…"
              }
              className="w-full px-3 py-2 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 resize-y min-h-[72px] placeholder:text-text-muted"
            />
          </div>

          {movingToDone && (
            <div>
              <label className="block text-xs font-semibold text-graphite mb-1">
                Evidências{" "}
                <span className="font-normal text-text-muted">(opcional)</span>
              </label>
              <label className="flex flex-col items-center justify-center gap-1 px-3 py-2.5 border-2 border-dashed border-bg-soft rounded-xl cursor-pointer hover:border-brand-300 hover:bg-brand-50/40 transition-all duration-200 ease-out">
                <span className="text-xs font-medium text-brand-700">
                  {uploading ? "Enviando…" : "Adicionar anexo"}
                </span>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={(e) => {
                    void handleUpload(e.target.files);
                    e.target.value = "";
                  }}
                  disabled={uploading || pending}
                  className="hidden"
                />
              </label>
              {media.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {media.map((m) => (
                    <div
                      key={m.url}
                      className="relative rounded-lg overflow-hidden border border-bg-soft aspect-video bg-bg-soft"
                    >
                      {m.type === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.url}
                          alt={m.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-text-muted p-1 text-center">
                          {m.name}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          setMedia((prev) =>
                            prev.filter((x) => x.url !== m.url)
                          )
                        }
                        className="absolute top-1 right-1 w-5 h-5 rounded-full bg-navy/80 text-white text-xs leading-none"
                        aria-label="Remover anexo"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-bg-soft bg-white px-4 sm:px-5 py-3 flex items-center gap-2 flex-wrap">
          {actionButtons}
        </div>
      </div>
    );
  }

  return (
    <li
      id={`demand-${item.id}`}
      className={`rounded-xl border bg-white p-4 scroll-mt-28 transition-all duration-300 ease-brand ${
        highlighted
          ? "border-brand-400 ring-2 ring-brand-400/30 shadow-card"
          : "border-bg-soft shadow-card"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ring-1 ${cfg.bgClass} ${cfg.textClass} ${cfg.ringClass}`}
            >
              {cfg.label}
            </span>
            {topic && (
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: topic.color }}
              >
                {topic.label}
              </span>
            )}
          </div>
          <p className="text-sm font-bold text-text mt-1.5">{item.category}</p>
          {item.description && (
            <p className="text-xs text-text-soft mt-1 leading-relaxed">
              {item.description}
            </p>
          )}
          {item.dueDate && !done && (
            <p className={`text-xs font-semibold mt-2 ${cfg.textClass}`}>
              Prazo {formatDateBR(item.dueDate)} · {formatRelativeDue(item.dueDate)}
            </p>
          )}
          {done && item.completedAt && (
            <div className="mt-2 text-xs text-teal-700 bg-teal-50 border border-teal-100 rounded-lg px-3 py-2">
              <p className="font-semibold">
                Concluída em {formatDateBR(item.completedAt)}
                {item.completedBy ? ` por ${item.completedBy.name}` : ""}
              </p>
              {item.completionNote && (
                <p className="mt-1 whitespace-pre-wrap text-teal-800/90">
                  {item.completionNote}
                </p>
              )}
              {existingMedia.length > 0 && (
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {existingMedia.map((m) => (
                    <a
                      key={m.url}
                      href={m.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg overflow-hidden border border-teal-100 bg-white aspect-video"
                    >
                      {m.type === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.url}
                          alt={m.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-[10px] text-text-muted p-1 truncate">
                          {m.name}
                        </div>
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {error && <p className="text-xs text-critical mt-2">{error}</p>}

      <div className="mt-3">
        {done ? (
          <button
            type="button"
            onClick={handleReopen}
            disabled={pending}
            className="text-xs font-semibold text-text-muted hover:text-graphite underline-offset-2 hover:underline disabled:opacity-50"
          >
            {pending ? "..." : "Reabrir demanda"}
          </button>
        ) : open ? (
          <div className="space-y-3 border-t border-bg-soft pt-3">
            <div>
              <label
                htmlFor={`demand-note-${item.id}`}
                className="block text-xs font-semibold text-graphite mb-1.5"
              >
                Justificativa{" "}
                <span className="font-normal text-text-muted">
                  (conclusão ou motivo do novo prazo)
                </span>
              </label>
              <textarea
                id={`demand-note-${item.id}`}
                ref={noteRef}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={5}
                placeholder="Descreva o que foi feito, fornecedor, valores, pendências remanescentes…"
                className="w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 resize-y min-h-[120px] placeholder:text-text-muted"
              />
            </div>

            <div
              ref={prazoSectionRef}
              className="rounded-xl border border-bg-soft bg-bg-soft/40 px-3 py-2.5"
            >
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={wantNewDue}
                  onChange={(e) => {
                    setWantNewDue(e.target.checked);
                    if (!e.target.checked) setNewDueDate("");
                  }}
                  className="rounded border-bg-soft text-brand-500 focus:ring-brand-400"
                />
                <span className="text-xs font-semibold text-graphite">
                  Definir novo prazo
                </span>
              </label>
              {wantNewDue && (
                <div className="mt-2">
                  <BrDateInput
                    value={newDueDate}
                    onChange={setNewDueDate}
                    className="w-full sm:w-40 px-3 py-2 border border-bg-soft rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                  />
                  <p className="text-[11px] text-text-muted mt-1">
                    A demanda permanece aberta com o novo prazo no board.
                  </p>
                </div>
              )}
            </div>

            {!wantNewDue && (
              <div>
                <label className="block text-xs font-semibold text-graphite mb-1.5">
                  Evidências{" "}
                  <span className="font-normal text-text-muted">
                    (fotos ou vídeos opcionais — só na conclusão)
                  </span>
                </label>
                <label className="flex flex-col items-center justify-center gap-2 p-4 border-2 border-dashed border-bg-soft rounded-xl cursor-pointer hover:border-brand-300 hover:bg-brand-50/40 transition-all duration-200 ease-out">
                  <span className="text-xs font-medium text-brand-700">
                    {uploading ? "Enviando…" : "Adicionar anexo"}
                  </span>
                  <input
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                    onChange={(e) => {
                      void handleUpload(e.target.files);
                      e.target.value = "";
                    }}
                    disabled={uploading || pending || wantNewDue}
                    className="hidden"
                  />
                </label>
                {media.length > 0 && (
                  <div className="grid grid-cols-3 gap-2 mt-2">
                    {media.map((m) => (
                      <div
                        key={m.url}
                        className="relative rounded-lg overflow-hidden border border-bg-soft aspect-video bg-bg-soft"
                      >
                        {m.type === "image" ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.url}
                            alt={m.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-text-muted p-1 text-center">
                            {m.name}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setMedia((prev) =>
                              prev.filter((x) => x.url !== m.url)
                            )
                          }
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-navy/80 text-white text-xs leading-none"
                          aria-label="Remover anexo"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 flex-wrap">
              {actionButtons}
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-100 px-3 py-1.5 rounded-lg transition-all duration-200 ease-out"
          >
            Concluir demanda
          </button>
        )}
      </div>
    </li>
  );
}
