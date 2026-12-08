import BrandMark from "@/components/BrandMark";
import Eyebrow from "@/components/ui/Eyebrow";
import { formatDateBR, formatDateTimeBR } from "@/lib/formatDate";
import {
  BLOCK_STATUS_LABELS,
  collectAllPhotosV2,
  collectAttentionHighlightsV2,
  deriveBlockStatus,
  deriveItemStatus,
  emptyAnswer,
  shiftLabel,
  type BlockStatus,
  type ItemAnswer,
  type PhotoRef,
  type PreviousMeter,
  type SupervisionPayloadV2,
} from "@/lib/supervision";
import type { SupervisionTemplate, TemplateBlock } from "@/lib/supervisionTemplate";

function statusChip(status: BlockStatus | "") {
  if (!status) return null;
  const tone =
    status === "ATENCAO"
      ? "bg-attention/15 text-attention border-attention/30"
      : status === "NA"
        ? "bg-bg-soft text-text-soft border-bg-soft"
        : "bg-good/15 text-good border-good/30";
  return (
    <span className={`inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-md border ${tone}`}>
      {BLOCK_STATUS_LABELS[status]}
    </span>
  );
}

function PhotoRow({ photos }: { photos: PhotoRef[] }) {
  if (!photos.length) return null;
  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 mt-2">
      {photos.map((p) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={p.url}
          src={p.url}
          alt={p.name}
          className="w-full aspect-square object-cover rounded-lg border border-bg-soft"
        />
      ))}
    </div>
  );
}

function filled(value?: string) {
  return Boolean(value && value.trim());
}

export default function SupervisionReportView({
  propertyName,
  reportDate,
  shift,
  responsibleName,
  responsibleRole,
  responsibleTime,
  submittedAt,
  payload,
  template,
  previousMeters = [],
}: {
  propertyName: string;
  reportDate: string;
  shift: string;
  responsibleName: string;
  responsibleRole?: string;
  responsibleTime?: string;
  submittedAt?: string;
  payload: SupervisionPayloadV2;
  template: SupervisionTemplate;
  previousMeters?: PreviousMeter[];
}) {
  const highlights = collectAttentionHighlightsV2(template, payload, previousMeters);
  const gallery = collectAllPhotosV2(template, payload);

  return (
    <div className="space-y-5 print-sheet text-text">
      <header className="border-b border-bg-soft pb-4">
        <div className="flex items-center gap-3">
          <BrandMark size="md" />
          <div>
            <Eyebrow>Relatório digital</Eyebrow>
            <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
              Supervisão — {propertyName}
            </h1>
          </div>
        </div>
        <p className="text-sm text-text-soft mt-3">
          {formatDateBR(reportDate)} · {shiftLabel(shift)}
          {responsibleTime ? ` · ${responsibleTime}` : ""}
          {submittedAt ? ` · enviado ${formatDateTimeBR(submittedAt)}` : ""}
        </p>
        <p className="text-sm text-text mt-2">
          <span className="font-semibold text-navy">{responsibleName}</span>
          {responsibleRole ? ` · ${responsibleRole}` : ""}
        </p>
      </header>

      {highlights.length > 0 && (
        <section className="rounded-2xl border border-attention/30 bg-attention/10 p-4 break-inside-avoid">
          <h2 className="text-sm font-bold text-navy">Pontos de atenção</h2>
          <ul className="mt-2 space-y-1 text-sm">
            {highlights.map((h, i) => (
              <li key={`${h.blockTitle}-${i}`}>
                <span className="font-semibold">{h.blockTitle}:</span> {h.detail}
              </li>
            ))}
          </ul>
        </section>
      )}

      {template.blocks.map((block) => (
        <section key={block.id} className="break-inside-avoid">
          <div className="flex items-center justify-between gap-2 mb-2">
            <h2 className="text-base font-bold text-navy tracking-tight">{block.title}</h2>
            {statusChip(deriveBlockStatus(block, payload, previousMeters))}
          </div>
          <BlockBody
            block={block}
            payload={payload}
            previousMeters={previousMeters}
          />
        </section>
      ))}

      {gallery.length > 0 && (
        <section>
          <h2 className="text-base font-bold text-navy tracking-tight mb-3">
            Fotos por item
          </h2>
          <div className="space-y-4">
            {gallery.map((g) => (
              <div key={g.label} className="break-inside-avoid">
                <p className="text-xs font-semibold text-text-soft mb-1">{g.label}</p>
                <PhotoRow photos={g.photos} />
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function BlockBody({
  block,
  payload,
  previousMeters,
}: {
  block: TemplateBlock;
  payload: SupervisionPayloadV2;
  previousMeters: PreviousMeter[];
}) {
  if (block.kind === "text") {
    const ans = payload.answers[block.id] || emptyAnswer();
    return (
      <div>
        <p className="text-sm whitespace-pre-wrap">{ans.notes?.trim() || "—"}</p>
        <PhotoRow photos={ans.photos || []} />
      </div>
    );
  }

  if (block.kind === "vendor" || block.kind === "ticket") {
    const rows = payload.extraRows[block.id] || [];
    if (!rows.length) {
      return (
        <p className="text-sm text-text-soft">
          {block.kind === "vendor" ? "Nenhum prestador." : "Sem chamados."}
        </p>
      );
    }
    return (
      <ul className="space-y-2">
        {rows.map((row, i) => (
          <li key={i} className="text-sm border border-bg-soft rounded-xl p-3">
            <p className="font-semibold text-navy">
              {block.kind === "vendor"
                ? row.firma || "Empresa"
                : row.prestador || "Fornecedor"}
            </p>
            <p className="text-text-soft">
              {block.kind === "vendor" ? row.atividade : row.protocolo}
            </p>
            <PhotoRow photos={row.photos || []} />
          </li>
        ))}
      </ul>
    );
  }

  if (block.kind === "issue") {
    const carried = Object.entries(payload.answers).filter(([, a]) => a.carriedFrom);
    const rows = payload.extraRows[block.id] || [];
    if (!carried.length && !rows.length) {
      return <p className="text-sm text-text-soft">Sem pendências.</p>;
    }
    return (
      <ul className="space-y-2">
        {[...carried.map(([, a]) => a), ...rows].map((item, i) => (
          <li key={i} className="text-sm border border-bg-soft rounded-xl p-3">
            <p className="font-semibold text-navy">{item.descricao || "Pendência"}</p>
            <p className="text-text-soft">
              {[
                item.local,
                item.issueStatus === "RESOLVIDO"
                  ? "Resolvido"
                  : item.issueStatus === "EM_ACOMPANHAMENTO"
                    ? "Em acompanhamento"
                    : "Pendente",
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {filled(item.notes) && <p className="mt-1">{item.notes}</p>}
            <PhotoRow photos={item.photos || []} />
          </li>
        ))}
      </ul>
    );
  }

  if (!block.items.length) {
    return <p className="text-sm text-text-soft">Sem itens neste bloco.</p>;
  }

  return (
    <ul className="space-y-2">
      {block.items.map((item) => {
        const ans = payload.answers[item.id] || emptyAnswer();
        const prev = previousMeters.find((m) => m.itemId === item.id)?.reading ?? null;
        return (
          <li key={item.id} className="text-sm border border-bg-soft rounded-xl p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-navy">{item.name}</span>
              {statusChip(deriveItemStatus(block, item, ans, prev))}
            </div>
            <ItemSummary block={block} answer={ans} />
            {filled(ans.notes) && <p className="mt-1">{ans.notes}</p>}
            <PhotoRow photos={ans.photos || []} />
          </li>
        );
      })}
    </ul>
  );
}

function ItemSummary({
  block,
  answer,
}: {
  block: TemplateBlock;
  answer: ItemAnswer;
}) {
  if (block.kind === "staff" && filled(answer.quantity)) {
    return <p className="tabular-nums text-text-soft">{answer.quantity}</p>;
  }
  if (block.kind === "meter" && filled(answer.reading)) {
    return <p className="tabular-nums">{answer.reading}</p>;
  }
  if (block.kind === "pool") {
    return (
      <p>
        Cloro {answer.cloro || "—"} · pH {answer.ph || "—"} · Temp.{" "}
        {answer.temperatura || "—"}
      </p>
    );
  }
  return null;
}
