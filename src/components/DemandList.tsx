"use client";

import { useMemo, useState } from "react";
import { apiFetch } from "@/lib/authClient";
import {
  DemandLike,
  DemandStatus,
  STATUS_CONFIG,
  formatRelativeDue,
  getDemandStatus,
  sortByUrgency,
  topicForDemand,
} from "@/lib/demand";
import { formatDateBR } from "@/lib/formatDate";

export interface DemandItem extends DemandLike {
  id: string;
  description: string;
  category: string;
  groupName: string;
  dueDate: string | null;
  completedAt: string | null;
  completionNote: string | null;
  completionMedia?: string | null;
  completedBy: { id: string; name: string } | null;
  source?: {
    activityId: string;
    date: string;
    title?: string;
    summary?: string;
    user?: { name: string };
    agendaType?: string;
    meetingType?: string;
  };
}

interface Props {
  items: DemandItem[];
  emptyLabel?: string;
  readonly?: boolean;
  onChanged?: (item: DemandItem) => void;
  groupByStatus?: boolean;
}

export default function DemandList({
  items,
  emptyLabel = "Tudo sob controle — nenhuma demanda em andamento.",
  readonly = false,
  onChanged,
  groupByStatus = true,
}: Props) {
  const sorted = useMemo(() => sortByUrgency(items), [items]);

  if (sorted.length === 0) {
    return (
      <div className="text-center py-10 text-sm text-gray-400 italic">
        {emptyLabel}
      </div>
    );
  }

  if (!groupByStatus) {
    return (
      <ul className="space-y-2.5">
        {sorted.map((item) => (
          <DemandCard
            key={item.id}
            item={item}
            readonly={readonly}
            onChanged={onChanged}
          />
        ))}
      </ul>
    );
  }

  const buckets: Record<DemandStatus, DemandItem[]> = {
    OVERDUE: [],
    DUE_SOON: [],
    ON_TRACK: [],
    NO_DEADLINE: [],
    DONE: [],
  };
  for (const item of sorted) {
    buckets[getDemandStatus(item)].push(item);
  }

  const order: DemandStatus[] = ["OVERDUE", "DUE_SOON", "ON_TRACK", "DONE"];

  return (
    <div className="space-y-6">
      {order.map((status) => {
        const bucket = buckets[status];
        if (bucket.length === 0) return null;
        const cfg = STATUS_CONFIG[status];
        return (
          <div key={status}>
            <div className="flex items-center gap-2 mb-2.5">
              <span
                className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ring-1 ${cfg.bgClass} ${cfg.textClass} ${cfg.ringClass}`}
              >
                {cfg.label} · {bucket.length}
              </span>
              <div className="flex-1 h-px bg-gray-100" />
            </div>
            <ul className="space-y-2.5">
              {bucket.map((item) => (
                <DemandCard
                  key={item.id}
                  item={item}
                  readonly={readonly}
                  onChanged={onChanged}
                />
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

function DemandCard({
  item,
  readonly,
  onChanged,
}: {
  item: DemandItem;
  readonly: boolean;
  onChanged?: (item: DemandItem) => void;
}) {
  const status = getDemandStatus(item);
  const cfg = STATUS_CONFIG[status];
  const topic = topicForDemand(item.groupName);
  const [completing, setCompleting] = useState(false);
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  const isMeeting = item.source?.agendaType === "reuniao";

  const handleComplete = async () => {
    setPending(true);
    setError("");
    try {
      const res = await apiFetch(`/api/agenda-items/${item.id}/complete`, {
        method: "POST",
        body: JSON.stringify({ note }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setError(j.error || "Erro ao concluir.");
        return;
      }
      const updated = (await res.json()) as DemandItem;
      onChanged?.({ ...item, ...updated });
      setCompleting(false);
      setNote("");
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
      const updated = (await res.json()) as DemandItem;
      onChanged?.({ ...item, ...updated });
    } catch {
      setError("Erro de conexão.");
    } finally {
      setPending(false);
    }
  };

  return (
    <li
      className="bg-white rounded-xl border p-4 break-inside-avoid"
      style={{
        borderColor: status === "DONE" ? "#e5e7eb" : `${cfg.color}33`,
        background: status === "DONE" ? "#fafafa" : "#fff",
      }}
    >
      <div className="flex items-start gap-3">
        {topic && (
          <span
            className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
            style={{
              background: `${topic.color}15`,
              border: `1px solid ${topic.color}30`,
            }}
            title={topic.label}
          >
            <svg
              className="w-4 h-4"
              viewBox="0 0 24 24"
              fill="none"
              stroke={topic.color}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d={topic.iconPath} />
            </svg>
          </span>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            {topic && (
              <span
                className="text-[10px] font-semibold uppercase tracking-wider"
                style={{ color: topic.color }}
              >
                {topic.label}
              </span>
            )}
            <span className="text-sm font-bold text-gray-900">
              {item.category}
            </span>
            {isMeeting && item.source?.meetingType && (
              <span className="text-[10px] bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded">
                {item.source.meetingType}
              </span>
            )}
          </div>

          {item.description && (
            <p className="text-sm text-gray-600 mt-1 leading-relaxed">
              {item.description}
            </p>
          )}

          <div className="flex items-center gap-3 mt-2 flex-wrap text-xs">
            {item.dueDate && (
              <span
                className={`inline-flex items-center gap-1 font-semibold ${cfg.textClass}`}
              >
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
                {formatDateBR(item.dueDate)}
                <span className="text-gray-400 font-normal">
                  · {formatRelativeDue(item.dueDate)}
                </span>
              </span>
            )}
            {item.source && (
              <span className="text-gray-400">
                Aberta em{" "}
                {formatDateBR(item.source.date)}
                {item.source.user ? ` · ${item.source.user.name}` : ""}
              </span>
            )}
          </div>

          {item.completedAt && (
            <div className="mt-2 flex items-center gap-2 text-xs text-moss bg-sage-soft px-2.5 py-1.5 rounded-lg border border-sage/30">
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
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span>
                Concluída em{" "}
                {formatDateBR(item.completedAt)}
                {item.completedBy ? ` por ${item.completedBy.name}` : ""}
                {item.completionNote ? ` — ${item.completionNote}` : ""}
              </span>
            </div>
          )}

          {error && (
            <p className="text-xs text-red-600 mt-2">{error}</p>
          )}

          {!readonly && (
            <div className="mt-3">
              {item.completedAt ? (
                <button
                  type="button"
                  onClick={handleReopen}
                  disabled={pending}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-700 underline-offset-2 hover:underline disabled:opacity-50"
                >
                  {pending ? "..." : "Reabrir demanda"}
                </button>
              ) : completing ? (
                <div className="space-y-2">
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    placeholder="Observação de conclusão (opcional)"
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 resize-none placeholder:text-gray-400"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleComplete}
                      disabled={pending}
                      className="inline-flex items-center gap-1.5 bg-brand-500 hover:bg-brand-600 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
                    >
                      <svg
                        className="w-3.5 h-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M5 13l4 4L19 7"
                        />
                      </svg>
                      {pending ? "Concluindo..." : "Confirmar conclusão"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCompleting(false);
                        setNote("");
                      }}
                      disabled={pending}
                      className="text-xs text-gray-500 hover:text-gray-700 px-2 py-1.5"
                    >
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCompleting(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-moss bg-sage-soft hover:bg-sage-soft border border-sage/30 px-3 py-1.5 rounded-lg transition-colors"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                  Marcar como concluída
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
