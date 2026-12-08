"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import Card from "@/components/supervision/Card";
import Eyebrow from "@/components/ui/Eyebrow";
import { fieldClass, labelClass } from "@/components/supervision/fieldStyles";
import { apiFetch } from "@/lib/authClient";
import {
  BLOCK_KINDS,
  BLOCK_KIND_LABELS,
  newSupervisionId,
  type BlockKind,
  type SupervisionTemplate,
  type TemplateBlock,
  type TemplateItem,
} from "@/lib/supervisionTemplate";

function emptyItem(): TemplateItem {
  return { id: newSupervisionId(), name: "" };
}

function emptyBlock(): TemplateBlock {
  return {
    id: newSupervisionId(),
    title: "Novo bloco",
    kind: "checklist",
    hint: "",
    items: [emptyItem()],
  };
}

export default function SupervisionConfigEditor({
  propertyId,
  initial,
  onSaved,
}: {
  propertyId: string;
  initial: SupervisionTemplate;
  onSaved?: (template: SupervisionTemplate) => void;
}) {
  const [template, setTemplate] = useState<SupervisionTemplate>(initial);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  const setBlock = (id: string, patch: Partial<TemplateBlock>) => {
    setTemplate((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
    }));
  };

  const setItem = (blockId: string, itemId: string, patch: Partial<TemplateItem>) => {
    setTemplate((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id !== blockId
          ? b
          : {
              ...b,
              items: b.items.map((it) => (it.id === itemId ? { ...it, ...patch } : it)),
            }
      ),
    }));
  };

  const save = async () => {
    setSaving(true);
    setError("");
    setNote("");
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/supervision/config`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ template }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Não foi possível salvar o modelo.");
        return;
      }
      setTemplate(data.template);
      onSaved?.(data.template);
      setNote("Modelo salvo. Os próximos links usam estes blocos.");
    } catch {
      setError("Erro de conexão ao salvar.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="space-y-4">
      <div>
        <Eyebrow>Empreendimento</Eyebrow>
        <h2 className="text-lg font-bold text-navy tracking-tight mt-1">
          Blocos e itens do formulário
        </h2>
        <p className="text-sm text-text-soft mt-1">
          O supervisor só responde. Cadastre aqui piscinas, medidores, blocos e
          equipes deste condomínio.
        </p>
      </div>

      <div className="max-w-xs">
        <label className={labelClass} htmlFor="deadline">
          Horário limite do dia (aviso se não enviar)
        </label>
        <input
          id="deadline"
          type="number"
          min={0}
          max={23}
          className={fieldClass}
          value={template.deadlineHour}
          onChange={(e) =>
            setTemplate((prev) => ({
              ...prev,
              deadlineHour: Number(e.target.value),
            }))
          }
        />
      </div>

      <div className="space-y-3">
        {template.blocks.map((block, index) => (
          <div key={block.id} className="rounded-2xl border border-bg-soft p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-600">
                Bloco {index + 1}
              </p>
              <button
                type="button"
                className="text-xs font-semibold text-critical"
                onClick={() =>
                  setTemplate((prev) => ({
                    ...prev,
                    blocks: prev.blocks.filter((b) => b.id !== block.id),
                  }))
                }
              >
                Remover bloco
              </button>
            </div>
            <input
              className={fieldClass}
              value={block.title}
              onChange={(e) => setBlock(block.id, { title: e.target.value })}
              placeholder="Título do bloco"
            />
            <select
              className={fieldClass}
              value={block.kind}
              onChange={(e) =>
                setBlock(block.id, { kind: e.target.value as BlockKind })
              }
            >
              {BLOCK_KINDS.map((kind) => (
                <option key={kind} value={kind}>
                  {BLOCK_KIND_LABELS[kind]}
                </option>
              ))}
            </select>
            <input
              className={fieldClass}
              value={block.hint || ""}
              onChange={(e) => setBlock(block.id, { hint: e.target.value })}
              placeholder="Orientação (opcional)"
            />

            {(block.kind === "checklist" ||
              block.kind === "staff" ||
              block.kind === "meter" ||
              block.kind === "pool") && (
              <div className="space-y-2">
                {block.items.map((item) => (
                  <div key={item.id} className="flex flex-wrap gap-2 items-center">
                    <input
                      className={`${fieldClass} flex-1 min-w-[10rem]`}
                      value={item.name}
                      onChange={(e) =>
                        setItem(block.id, item.id, { name: e.target.value })
                      }
                      placeholder="Nome do item"
                    />
                    {block.kind === "meter" && (
                      <input
                        className={`${fieldClass} w-24`}
                        value={item.unit || ""}
                        onChange={(e) =>
                          setItem(block.id, item.id, { unit: e.target.value })
                        }
                        placeholder="Unid."
                      />
                    )}
                    <button
                      type="button"
                      className="text-xs font-semibold text-critical"
                      onClick={() =>
                        setBlock(block.id, {
                          items: block.items.filter((it) => it.id !== item.id),
                        })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="text-sm font-semibold text-brand-700"
                  onClick={() =>
                    setBlock(block.id, { items: [...block.items, emptyItem()] })
                  }
                >
                  + Item
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="ghost"
          onClick={() =>
            setTemplate((prev) => ({
              ...prev,
              blocks: [...prev.blocks, emptyBlock()],
            }))
          }
        >
          Adicionar bloco
        </Button>
        <Button type="button" variant="primary" disabled={saving} onClick={() => void save()}>
          {saving ? "Salvando…" : "Salvar modelo"}
        </Button>
      </div>
      {note && <p className="text-sm text-good">{note}</p>}
      {error && <p className="text-sm text-critical">{error}</p>}
    </Card>
  );
}
