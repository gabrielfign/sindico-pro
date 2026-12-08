"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import BrandMark from "@/components/BrandMark";
import Button from "@/components/ui/Button";
import Card from "@/components/supervision/Card";
import Eyebrow from "@/components/ui/Eyebrow";
import PhotoField from "@/components/supervision/PhotoField";
import StatusPills from "@/components/supervision/StatusPills";
import { fieldClass, labelClass } from "@/components/supervision/fieldStyles";
import { formatDateBR, formatDateTimeBR } from "@/lib/formatDate";
import {
  DEFAULT_METER_VARIATION_PCT,
  DEFAULT_POOL_RANGES,
  type SupervisionTemplate,
  type TemplateBlock,
  type TemplateItem,
} from "@/lib/supervisionTemplate";
import {
  SUPERVISION_ROLES,
  SUPERVISION_SHIFT_LABELS,
  SUPERVISION_SHIFTS,
  blockProgress,
  deriveBlockStatus,
  emptyAnswer,
  emptyPayloadV2,
  meterVariationAlert,
  parseNumber,
  poolItemAutoAttention,
  seedCarriedIssues,
  validateSupervisionV2,
  type BlockStatus,
  type CarriedIssue,
  type DraftHeader,
  type ItemAnswer,
  type PreviousMeter,
  type SupervisionPayloadV2,
  type SupervisionRole,
  type SupervisionShift,
} from "@/lib/supervision";

const DRAFT_PREFIX = "supervision-draft-v2:";

function draftKey(token: string) {
  return `${DRAFT_PREFIX}${token}`;
}

function patchAnswer(
  payload: SupervisionPayloadV2,
  key: string,
  patch: Partial<ItemAnswer>
): SupervisionPayloadV2 {
  return {
    ...payload,
    answers: {
      ...payload.answers,
      [key]: { ...(payload.answers[key] || emptyAnswer()), ...patch },
    },
  };
}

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
      {status === "ATENCAO" ? "Ponto de atenção" : status === "NA" ? "N/A" : "OK"}
    </span>
  );
}

function NotesAndPhoto({
  answer,
  onChange,
  uploadUrl,
  attention,
  disabled,
}: {
  answer: ItemAnswer;
  onChange: (patch: Partial<ItemAnswer>) => void;
  uploadUrl?: string;
  attention?: boolean;
  disabled?: boolean;
}) {
  return (
    <div className="space-y-2">
      <div>
        <label className={labelClass}>
          Observação{attention ? " (obrigatória)" : ""}
        </label>
        <textarea
          className={`${fieldClass} min-h-[72px]`}
          value={answer.notes || ""}
          disabled={disabled}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder={attention ? "Descreva o ponto de atenção" : "Opcional"}
        />
      </div>
      {attention && (
        <p className="text-xs text-attention">
          Inclua uma foto do ponto de atenção, se possível.
        </p>
      )}
      <PhotoField
        photos={answer.photos || []}
        onChange={(photos) => onChange({ photos })}
        uploadUrl={uploadUrl}
        disabled={disabled}
        label="Fotos"
      />
    </div>
  );
}

export default function SupervisionForm({
  token,
  propertyName,
  reportDate,
  expiresAt,
  template,
  previousMeters = [],
  carriedIssues = [],
  draft,
  onSubmitted,
}: {
  token: string;
  propertyName: string;
  reportDate: string;
  expiresAt?: string;
  template: SupervisionTemplate;
  previousMeters?: PreviousMeter[];
  carriedIssues?: CarriedIssue[];
  draft?: { payload: SupervisionPayloadV2; header: DraftHeader } | null;
  onSubmitted?: () => void;
}) {
  const [shift, setShift] = useState<SupervisionShift | "">(
    (draft?.header.shift as SupervisionShift) || ""
  );
  const [responsibleName, setResponsibleName] = useState(
    draft?.header.responsibleName || ""
  );
  const [responsibleRole, setResponsibleRole] = useState<SupervisionRole | "">(
    (draft?.header.responsibleRole as SupervisionRole) || ""
  );
  const [payload, setPayload] = useState<SupervisionPayloadV2>(() =>
    seedCarriedIssues(draft?.payload || emptyPayloadV2(), template, carriedIssues)
  );
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [draftSaved, setDraftSaved] = useState(false);
  const hydrated = useRef(false);
  const uploadUrl = `/api/s/${encodeURIComponent(token)}/upload`;

  useEffect(() => {
    if (hydrated.current) return;
    hydrated.current = true;
    if (draft?.payload && Object.keys(draft.payload.answers).length > 0) return;
    try {
      const raw = localStorage.getItem(draftKey(token));
      if (!raw) return;
      const parsed = JSON.parse(raw) as {
        shift?: string;
        responsibleName?: string;
        responsibleRole?: string;
        payload?: SupervisionPayloadV2;
      };
      if (parsed.shift) setShift(parsed.shift as SupervisionShift);
      if (parsed.responsibleName) setResponsibleName(parsed.responsibleName);
      if (parsed.responsibleRole) {
        setResponsibleRole(parsed.responsibleRole as SupervisionRole);
      }
      if (parsed.payload) {
        setPayload(seedCarriedIssues(parsed.payload, template, carriedIssues));
      }
    } catch {
      /* ignore */
    }
  }, [token, draft, template, carriedIssues]);

  useEffect(() => {
    const bundle = { shift, responsibleName, responsibleRole, payload };
    try {
      localStorage.setItem(draftKey(token), JSON.stringify(bundle));
    } catch {
      /* ignore */
    }
    const t = window.setTimeout(() => {
      void fetch(`/api/s/${encodeURIComponent(token)}/draft`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shift,
          responsibleName,
          responsibleRole,
          payload,
        }),
      })
        .then((res) => {
          if (res.ok) setDraftSaved(true);
        })
        .catch(() => undefined);
    }, 1600);
    return () => window.clearTimeout(t);
  }, [token, shift, responsibleName, responsibleRole, payload]);

  const progress = useMemo(() => blockProgress(template, payload), [template, payload]);

  const setItem = (id: string, patch: Partial<ItemAnswer>) => {
    setPayload((prev) => patchAnswer(prev, id, patch));
  };

  const extraRows = (blockId: string) => payload.extraRows[blockId] || [];

  const setExtra = (blockId: string, rows: ItemAnswer[]) => {
    setPayload((prev) => ({
      ...prev,
      extraRows: { ...prev.extraRows, [blockId]: rows },
    }));
  };

  const handleSubmit = async () => {
    setError("");
    const errors = validateSupervisionV2({
      shift,
      responsibleName,
      responsibleRole,
      template,
      payload,
      previousMeters,
    });
    if (errors.length) {
      setFieldErrors(errors.map((e) => e.message));
      setError(errors[0].message);
      return;
    }
    setFieldErrors([]);
    setSaving(true);
    try {
      const res = await fetch(`/api/s/${encodeURIComponent(token)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          shift,
          responsibleName,
          responsibleRole,
          payload,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Não foi possível enviar o relatório.");
        setFieldErrors((data.errors || []).map((e: { message: string }) => e.message));
        return;
      }
      try {
        localStorage.removeItem(draftKey(token));
      } catch {
        /* ignore */
      }
      onSubmitted?.();
    } catch {
      setError("Erro de conexão. O rascunho foi salvo — tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card className="space-y-4">
        <div className="flex items-center gap-3">
          <BrandMark size="sm" />
          <div>
            <Eyebrow>Relatório diário</Eyebrow>
            <h1 className="text-xl font-bold text-navy tracking-tight">
              {propertyName}
            </h1>
            <p className="text-sm text-text-soft">
              {formatDateBR(reportDate)}
              {expiresAt ? ` · expira ${formatDateTimeBR(expiresAt)}` : ""}
            </p>
          </div>
        </div>
        <p className="text-xs text-text-soft">
          {progress.done} de {progress.total} blocos preenchidos
          {draftSaved ? " · rascunho salvo" : ""}
        </p>
        <div className="grid gap-3">
          <div>
            <label className={labelClass} htmlFor="sup-name">
              Nome de quem preenche
            </label>
            <input
              id="sup-name"
              className={fieldClass}
              value={responsibleName}
              onChange={(e) => setResponsibleName(e.target.value)}
              autoComplete="name"
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="sup-role">
              Função
            </label>
            <select
              id="sup-role"
              className={fieldClass}
              value={responsibleRole}
              onChange={(e) => setResponsibleRole(e.target.value as SupervisionRole)}
            >
              <option value="">Selecione</option>
              {SUPERVISION_ROLES.map((role) => (
                <option key={role} value={role}>
                  {role}
                </option>
              ))}
            </select>
          </div>
          <div>
            <span className={labelClass}>Turno</span>
            <div className="grid grid-cols-2 gap-2">
              {SUPERVISION_SHIFTS.map((value) => (
                <button
                  key={value}
                  type="button"
                  data-on={shift === value}
                  onClick={() => setShift(value)}
                  className="rounded-xl border border-bg-soft px-3 py-2.5 text-sm font-semibold text-text-soft data-[on=true]:bg-navy data-[on=true]:text-white data-[on=true]:border-navy transition-all duration-200 ease-out"
                >
                  {SUPERVISION_SHIFT_LABELS[value]}
                </button>
              ))}
            </div>
          </div>
        </div>
      </Card>

      {template.blocks.map((block, index) => (
        <BlockCard
          key={block.id}
          index={index}
          total={template.blocks.length}
          block={block}
          payload={payload}
          previousMeters={previousMeters}
          uploadUrl={uploadUrl}
          onItem={setItem}
          extra={extraRows(block.id)}
          onExtra={(rows) => setExtra(block.id, rows)}
        />
      ))}

      {fieldErrors.length > 0 && (
        <Card className="border-attention/40">
          <p className="text-sm font-semibold text-navy">Falta preencher</p>
          <ul className="mt-2 space-y-1 text-sm text-text-soft">
            {fieldErrors.slice(0, 8).map((msg) => (
              <li key={msg}>• {msg}</li>
            ))}
          </ul>
        </Card>
      )}
      {error && <p className="text-sm text-critical">{error}</p>}

      <Button
        type="button"
        variant="primary"
        className="w-full"
        disabled={saving}
        onClick={() => void handleSubmit()}
      >
        {saving ? "Enviando…" : "Enviar relatório"}
      </Button>
    </div>
  );
}

function BlockCard({
  index,
  total,
  block,
  payload,
  previousMeters,
  uploadUrl,
  onItem,
  extra,
  onExtra,
}: {
  index: number;
  total: number;
  block: TemplateBlock;
  payload: SupervisionPayloadV2;
  previousMeters: PreviousMeter[];
  uploadUrl: string;
  onItem: (id: string, patch: Partial<ItemAnswer>) => void;
  extra: ItemAnswer[];
  onExtra: (rows: ItemAnswer[]) => void;
}) {
  const autoStatus = deriveBlockStatus(block, payload, previousMeters);
  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <Eyebrow>
            Bloco {index + 1} de {total}
          </Eyebrow>
          <h2 className="text-lg font-bold text-navy tracking-tight mt-1">
            {block.title}
          </h2>
          {block.hint && (
            <p className="text-sm text-text-soft mt-1">{block.hint}</p>
          )}
        </div>
        {statusChip(autoStatus)}
      </div>
      <BlockFields
        block={block}
        payload={payload}
        previousMeters={previousMeters}
        uploadUrl={uploadUrl}
        onItem={onItem}
        extra={extra}
        onExtra={onExtra}
      />
    </Card>
  );
}

function BlockFields({
  block,
  payload,
  previousMeters,
  uploadUrl,
  onItem,
  extra,
  onExtra,
}: {
  block: TemplateBlock;
  payload: SupervisionPayloadV2;
  previousMeters: PreviousMeter[];
  uploadUrl: string;
  onItem: (id: string, patch: Partial<ItemAnswer>) => void;
  extra: ItemAnswer[];
  onExtra: (rows: ItemAnswer[]) => void;
}) {
  if (block.kind === "text") {
    const ans = payload.answers[block.id] || emptyAnswer();
    return (
      <NotesAndPhoto
        answer={ans}
        onChange={(patch) => onItem(block.id, patch)}
        uploadUrl={uploadUrl}
      />
    );
  }

  if (block.kind === "vendor" || block.kind === "ticket") {
    return (
      <div className="space-y-3">
        {extra.map((row, i) => (
          <div key={i} className="rounded-xl border border-bg-soft p-3 space-y-2">
            {block.kind === "vendor" ? (
              <>
                <input
                  className={fieldClass}
                  placeholder="Empresa"
                  value={row.firma || ""}
                  onChange={(e) => {
                    const next = [...extra];
                    next[i] = { ...row, firma: e.target.value };
                    onExtra(next);
                  }}
                />
                <input
                  className={fieldClass}
                  placeholder="Atividade executada"
                  value={row.atividade || ""}
                  onChange={(e) => {
                    const next = [...extra];
                    next[i] = { ...row, atividade: e.target.value };
                    onExtra(next);
                  }}
                />
              </>
            ) : (
              <>
                <input
                  className={fieldClass}
                  placeholder="Fornecedor"
                  value={row.prestador || ""}
                  onChange={(e) => {
                    const next = [...extra];
                    next[i] = { ...row, prestador: e.target.value };
                    onExtra(next);
                  }}
                />
                <input
                  className={fieldClass}
                  placeholder="Número de protocolo"
                  value={row.protocolo || ""}
                  onChange={(e) => {
                    const next = [...extra];
                    next[i] = { ...row, protocolo: e.target.value };
                    onExtra(next);
                  }}
                />
              </>
            )}
            <button
              type="button"
              className="text-xs font-semibold text-critical"
              onClick={() => onExtra(extra.filter((_, j) => j !== i))}
            >
              Remover
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onExtra([...extra, emptyAnswer()])}
          className="w-full text-sm font-semibold text-brand-700 border border-dashed border-brand-200 rounded-xl py-2.5 hover:bg-brand-50 transition-all duration-300 ease-brand"
        >
          + Adicionar
        </button>
      </div>
    );
  }

  if (block.kind === "issue") {
    const carried = Object.entries(payload.answers).filter(([, a]) => a.carriedFrom);
    return (
      <div className="space-y-3">
        {carried.map(([key, ans]) => (
          <div key={key} className="rounded-xl border border-bg-soft p-3 space-y-2">
            <p className="text-sm font-semibold text-navy">{ans.descricao}</p>
            {ans.local && <p className="text-xs text-text-soft">{ans.local}</p>}
            <select
              className={fieldClass}
              value={ans.issueStatus || ""}
              onChange={(e) =>
                onItem(key, { issueStatus: e.target.value as ItemAnswer["issueStatus"] })
              }
            >
              <option value="">Atualizar status</option>
              <option value="PENDENTE">Pendente</option>
              <option value="EM_ACOMPANHAMENTO">Em acompanhamento</option>
              <option value="RESOLVIDO">Resolvido</option>
            </select>
            <NotesAndPhoto
              answer={ans}
              onChange={(patch) => onItem(key, patch)}
              uploadUrl={uploadUrl}
              attention={ans.issueStatus !== "RESOLVIDO"}
            />
          </div>
        ))}
        {extra.map((row, i) => (
          <div key={`n-${i}`} className="rounded-xl border border-bg-soft p-3 space-y-2">
            <input
              className={fieldClass}
              placeholder="Descrição da pendência"
              value={row.descricao || ""}
              onChange={(e) => {
                const next = [...extra];
                next[i] = { ...row, descricao: e.target.value, issueStatus: row.issueStatus || "PENDENTE" };
                onExtra(next);
              }}
            />
            <input
              className={fieldClass}
              placeholder="Local"
              value={row.local || ""}
              onChange={(e) => {
                const next = [...extra];
                next[i] = { ...row, local: e.target.value };
                onExtra(next);
              }}
            />
            <button
              type="button"
              className="text-xs font-semibold text-critical"
              onClick={() => onExtra(extra.filter((_, j) => j !== i))}
            >
              Remover
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => onExtra([...extra, { ...emptyAnswer(), issueStatus: "PENDENTE" }])}
          className="w-full text-sm font-semibold text-brand-700 border border-dashed border-brand-200 rounded-xl py-2.5 hover:bg-brand-50 transition-all duration-300 ease-brand"
        >
          + Nova pendência
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {block.items.map((item) => (
        <ItemFields
          key={item.id}
          block={block}
          item={item}
          answer={payload.answers[item.id] || emptyAnswer()}
          previous={previousMeters.find((m) => m.itemId === item.id)}
          uploadUrl={uploadUrl}
          onChange={(patch) => onItem(item.id, patch)}
        />
      ))}
      {block.items.length === 0 && (
        <p className="text-sm text-text-soft">
          Nenhum item cadastrado neste bloco para o empreendimento.
        </p>
      )}
    </div>
  );
}

function ItemFields({
  block,
  item,
  answer,
  previous,
  uploadUrl,
  onChange,
}: {
  block: TemplateBlock;
  item: TemplateItem;
  answer: ItemAnswer;
  previous?: PreviousMeter;
  uploadUrl: string;
  onChange: (patch: Partial<ItemAnswer>) => void;
}) {
  const attention =
    answer.status === "ATENCAO" ||
    (block.kind === "pool" && poolItemAutoAttention(item, answer)) ||
    (block.kind === "meter" &&
      meterVariationAlert(
        parseNumber(answer.reading),
        previous?.reading ?? null,
        item.variationPct ?? DEFAULT_METER_VARIATION_PCT
      ).alert);

  return (
    <div className="rounded-xl border border-bg-soft p-3 space-y-3">
      <p className="text-sm font-semibold text-navy">{item.name}</p>

      {block.kind === "checklist" && (
        <StatusPills
          value={answer.status || ""}
          onChange={(status) => onChange({ status })}
        />
      )}

      {block.kind === "staff" && (
        <input
          className={fieldClass}
          inputMode="numeric"
          placeholder="Quantidade"
          value={answer.quantity || ""}
          onChange={(e) => onChange({ quantity: e.target.value })}
        />
      )}

      {block.kind === "meter" && (
        <div className="space-y-2">
          <input
            className={fieldClass}
            inputMode="decimal"
            placeholder={item.unit ? `Leitura (${item.unit})` : "Leitura"}
            value={answer.reading || ""}
            onChange={(e) => onChange({ reading: e.target.value })}
          />
          {previous && (
            <p className="text-xs text-text-soft">
              Anterior: {previous.reading}
              {(() => {
                const v = meterVariationAlert(
                  parseNumber(answer.reading),
                  previous.reading,
                  item.variationPct ?? DEFAULT_METER_VARIATION_PCT
                );
                if (v.delta == null) return "";
                const pct = v.deltaPct != null ? ` (${v.deltaPct.toFixed(1)}%)` : "";
                return ` · variação ${v.delta > 0 ? "+" : ""}${v.delta}${pct}`;
              })()}
            </p>
          )}
          {attention && (
            <p className="text-xs text-attention">
              Variação fora do esperado em relação à leitura anterior.
            </p>
          )}
        </div>
      )}

      {block.kind === "pool" && (
        <div className="grid grid-cols-3 gap-2">
          <input
            className={fieldClass}
            inputMode="decimal"
            placeholder={`Cloro ${item.cloroMin ?? DEFAULT_POOL_RANGES.cloroMin}–${item.cloroMax ?? DEFAULT_POOL_RANGES.cloroMax}`}
            value={answer.cloro || ""}
            onChange={(e) => onChange({ cloro: e.target.value })}
          />
          <input
            className={fieldClass}
            inputMode="decimal"
            placeholder={`pH ${item.phMin ?? DEFAULT_POOL_RANGES.phMin}–${item.phMax ?? DEFAULT_POOL_RANGES.phMax}`}
            value={answer.ph || ""}
            onChange={(e) => onChange({ ph: e.target.value })}
          />
          <input
            className={fieldClass}
            inputMode="decimal"
            placeholder={`Temp. ${item.tempMin ?? DEFAULT_POOL_RANGES.tempMin}–${item.tempMax ?? DEFAULT_POOL_RANGES.tempMax}`}
            value={answer.temperatura || ""}
            onChange={(e) => onChange({ temperatura: e.target.value })}
          />
        </div>
      )}

      <NotesAndPhoto
        answer={answer}
        onChange={onChange}
        uploadUrl={uploadUrl}
        attention={Boolean(attention)}
      />
    </div>
  );
}
