"use client";

import EffortChart from "@/components/EffortChart";
import { computeEffort, type EffortTopicConfig } from "@/lib/effort";
import {
  getDemandStatus,
  topicForDemand,
  type DemandLike,
} from "@/lib/demand";
import { formatDateBR } from "@/lib/formatDate";

const MAX_PHOTO_THUMBS = 5;

export interface EffortVisitAgendaItem {
  id?: string;
  groupName: string;
  category?: string;
  description?: string | null;
  dueDate?: string | Date | null;
  completedAt?: string | Date | null;
}

export interface EffortVisitMedia {
  id?: string;
  url: string;
  type: string;
  name?: string;
}

export interface EffortVisitLog {
  id: string;
  date: string;
  summary: string;
  agendaType: string;
  meetingType?: string | null;
  userName: string;
  agendaItems: EffortVisitAgendaItem[];
  media?: EffortVisitMedia[];
}

type PrazoBucket = "emPrazo" | "foraPrazo";

const BUCKET_STYLE: Record<
  PrazoBucket,
  {
    label: string;
    headerClass: string;
    pillClass: string;
    iconClass: string;
  }
> = {
  emPrazo: {
    label: "Em prazo",
    headerClass: "text-emerald-700",
    pillClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200 print:bg-emerald-50",
    iconClass: "text-emerald-700",
  },
  foraPrazo: {
    label: "Fora do prazo",
    headerClass: "text-red-700",
    pillClass:
      "bg-red-50 text-red-700 border-red-200 print:bg-red-50",
    iconClass: "text-red-700",
  },
};

function toDemandLike(item: EffortVisitAgendaItem): DemandLike {
  return {
    id: item.id,
    groupName: item.groupName,
    category: item.category ?? "",
    description: item.description,
    dueDate: item.dueDate,
    completedAt: item.completedAt,
  };
}

function bucketForItem(item: EffortVisitAgendaItem): PrazoBucket | null {
  if (item.completedAt || !item.dueDate) return null;
  const status = getDemandStatus(toDemandLike(item));
  if (status === "OVERDUE") return "foraPrazo";
  if (status === "ON_TRACK" || status === "DUE_SOON") return "emPrazo";
  return null;
}

function itemLabel(item: EffortVisitAgendaItem): string {
  const cat = item.category?.trim();
  if (cat) return cat;
  const desc = item.description?.trim();
  if (desc) return desc.length > 40 ? `${desc.slice(0, 40)}…` : desc;
  return "Demanda";
}

function sortByDueDate(items: EffortVisitAgendaItem[]): EffortVisitAgendaItem[] {
  return [...items].sort((a, b) => {
    const da = a.dueDate ? new Date(a.dueDate).getTime() : 0;
    const db = b.dueDate ? new Date(b.dueDate).getTime() : 0;
    return da - db;
  });
}

function BucketHeaderIcon({
  bucket,
  className,
}: {
  bucket: PrazoBucket;
  className?: string;
}) {
  if (bucket === "emPrazo") {
    return (
      <svg
        className={className}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d="M9 12l2 2 4-4" />
        <circle cx="12" cy="12" r="9" />
      </svg>
    );
  }
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5" />
      <path d="M12 16h.01" />
    </svg>
  );
}

function DemandPill({
  item,
  bucket,
}: {
  item: EffortVisitAgendaItem;
  bucket: PrazoBucket;
}) {
  const style = BUCKET_STYLE[bucket];
  const topic: EffortTopicConfig | null = topicForDemand(item.groupName);

  return (
    <li
      className={`inline-flex items-center gap-1.5 max-w-full rounded-md border px-2 py-1 ${style.pillClass}`}
      style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
    >
      {topic ? (
        <svg
          className="w-3 h-3 shrink-0"
          viewBox="0 0 24 24"
          fill="none"
          stroke={topic.color}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
        >
          <path d={topic.iconPath} />
        </svg>
      ) : (
        <span
          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
            bucket === "emPrazo" ? "bg-emerald-500" : "bg-red-500"
          }`}
          aria-hidden
        />
      )}
      <span className="text-[11px] font-medium truncate leading-none">
        {itemLabel(item)}
      </span>
      {item.dueDate ? (
        <span className="text-[10px] tabular-nums opacity-80 shrink-0 leading-none">
          {formatDateBR(item.dueDate)}
        </span>
      ) : null}
    </li>
  );
}

function PrazoBucketBlock({
  bucket,
  items,
}: {
  bucket: PrazoBucket;
  items: EffortVisitAgendaItem[];
}) {
  if (items.length === 0) return null;
  const style = BUCKET_STYLE[bucket];

  return (
    <div className="space-y-1.5">
      <div className={`flex items-center gap-1.5 ${style.headerClass}`}>
        <BucketHeaderIcon bucket={bucket} className="w-3.5 h-3.5 shrink-0" />
        <span className="text-[11px] font-semibold">
          {style.label}
          <span className="font-normal opacity-80">
            {" "}
            ({items.length})
          </span>
        </span>
      </div>
      <ul className="flex flex-wrap gap-1.5">
        {items.map((item, i) => (
          <DemandPill
            key={item.id ?? `${bucket}-${i}`}
            item={item}
            bucket={bucket}
          />
        ))}
      </ul>
    </div>
  );
}

function PrazoSummary({ items }: { items: EffortVisitAgendaItem[] }) {
  const emPrazo: EffortVisitAgendaItem[] = [];
  const foraPrazo: EffortVisitAgendaItem[] = [];

  for (const item of items) {
    const bucket = bucketForItem(item);
    if (bucket === "emPrazo") emPrazo.push(item);
    else if (bucket === "foraPrazo") foraPrazo.push(item);
  }

  if (emPrazo.length === 0 && foraPrazo.length === 0) return null;

  return (
    <div className="mt-2.5 space-y-2.5">
      <p className="text-[10px] uppercase tracking-wider font-semibold text-text-soft">
        Prazo
      </p>
      <PrazoBucketBlock bucket="emPrazo" items={sortByDueDate(emPrazo)} />
      <PrazoBucketBlock bucket="foraPrazo" items={sortByDueDate(foraPrazo)} />
    </div>
  );
}

function PhotoThumbs({ media }: { media: EffortVisitMedia[] }) {
  const photos = media
    .filter((m) => m.type === "image" && m.url)
    .slice(0, MAX_PHOTO_THUMBS);

  if (photos.length === 0) return null;

  return (
    <div className="mt-2.5">
      <p className="text-[10px] uppercase tracking-wider font-semibold text-text-soft mb-1.5">
        Fotos
        {media.filter((m) => m.type === "image").length > MAX_PHOTO_THUMBS ? (
          <span className="font-normal normal-case tracking-normal text-text-soft/80">
            {" "}
            (até {MAX_PHOTO_THUMBS})
          </span>
        ) : null}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {photos.map((photo, index) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={photo.id ?? `${photo.url}-${index}`}
            src={photo.url}
            alt={photo.name || `Foto ${index + 1}`}
            width={56}
            height={56}
            className="h-14 w-14 rounded-md object-cover border border-bg-soft bg-bg-soft print:h-12 print:w-12"
            style={{ printColorAdjust: "exact", WebkitPrintColorAdjust: "exact" }}
          />
        ))}
      </div>
    </div>
  );
}

/**
 * Bloco de visita do Relatório de esforço (tela + impressão + link compartilhado).
 * Demandas = AgendaItem ligados ao ActivityLog da visita.
 */
export default function EffortVisitBlock({ log }: { log: EffortVisitLog }) {
  const effort = computeEffort({
    agendaType: log.agendaType,
    agendaItems: log.agendaItems.map((a, i) => ({
      id: a.id ?? i,
      groupName: a.groupName,
      category: a.category || "",
      description: a.description || "",
    })),
  });
  const dominant = effort.dominant;
  const media = log.media || [];

  return (
    <li className="py-3.5 break-inside-avoid">
      <div className="flex items-start justify-between gap-4">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-semibold text-graphite tabular-nums">
              {formatDateBR(log.date)}
            </span>
            <span className="text-[11px] text-text-soft">·</span>
            <span className="text-xs text-text-soft">{log.userName}</span>
            {log.agendaType === "reuniao" && (
              <span className="text-[10px] bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded-md">
                Reunião{log.meetingType ? ` · ${log.meetingType}` : ""}
              </span>
            )}
            {log.agendaType === "acompanhamento" && (
              <span className="text-[10px] bg-brand-50 text-brand-700 px-1.5 py-0.5 rounded-md">
                Acompanhamento
              </span>
            )}
          </div>

          <p className="text-sm text-text mt-1.5 leading-relaxed line-clamp-2">
            {log.summary}
          </p>

          {effort.total > 0 && (
            <div className="mt-2 flex items-center gap-2.5 max-w-sm">
              <span className="text-[10px] uppercase tracking-wider text-text-soft font-semibold shrink-0">
                Esforço
              </span>
              <div className="min-w-0 flex-1">
                <EffortChart breakdown={effort} variant="mini" showPercent={false} />
              </div>
            </div>
          )}

          <PrazoSummary items={log.agendaItems} />
          <PhotoThumbs media={media} />
        </div>

        {dominant && dominant.weight > 0 && (
          <div className="text-right shrink-0 w-[7.5rem]">
            <span className="text-[10px] uppercase tracking-wider text-text-soft font-semibold">
              Foco
            </span>
            <div className="flex items-center justify-end gap-1.5 mt-0.5">
              <svg
                className="w-3.5 h-3.5 shrink-0"
                viewBox="0 0 24 24"
                fill="none"
                stroke={dominant.topic.color}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
              >
                <path d={dominant.topic.iconPath} />
              </svg>
              <p
                className="text-sm font-bold leading-tight"
                style={{ color: dominant.topic.color }}
              >
                {dominant.topic.label}
              </p>
            </div>
            <p
              className="mt-1 text-base font-bold tabular-nums leading-none"
              style={{ color: dominant.topic.color }}
            >
              {dominant.percent.toFixed(0)}%
            </p>
          </div>
        )}
      </div>
    </li>
  );
}
