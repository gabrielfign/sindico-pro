"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { apiFetch, getSessionUser } from "@/lib/authClient";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  CONTACT_ROLE_LABELS,
  CONTACT_ROLES,
  ContactRole,
  isValidContactEmail,
  normalizeContactRole,
} from "@/lib/propertyContacts";

export interface PropertyContactRow {
  id: string;
  name: string;
  email: string;
  role: string;
  isDefault: boolean;
}

interface Props {
  propertyId: string;
}

const emptyForm = {
  name: "",
  email: "",
  role: "PREPOSTO" as ContactRole,
  isDefault: false,
};

const inputClass =
  "mt-1 w-full px-3 py-2 border border-bg-soft rounded-xl text-sm bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400";

export default function PropertyContactsPanel({ propertyId }: Props) {
  const [contacts, setContacts] = useState<PropertyContactRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [pendingRemove, setPendingRemove] =
    useState<PropertyContactRow | null>(null);
  const [removing, setRemoving] = useState(false);

  const sessionRole = getSessionUser()?.currentOrgRole;
  const canDelete = sessionRole === "OWNER" || sessionRole === "ADMIN";

  const closeForm = () => {
    setShowForm(false);
    setEditingId(null);
    setForm(emptyForm);
    setError("");
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(emptyForm);
    setError("");
    setShowForm(true);
  };

  const openEdit = (contact: PropertyContactRow) => {
    setEditingId(contact.id);
    setForm({
      name: contact.name,
      email: contact.email,
      role: normalizeContactRole(contact.role),
      isDefault: contact.isDefault,
    });
    setError("");
    setShowForm(true);
  };

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/contacts`);
      if (!res.ok) throw new Error("fail");
      const data = await res.json();
      setContacts(data.contacts || []);
    } catch {
      setError("Não foi possível carregar os contatos.");
    } finally {
      setLoading(false);
    }
  }, [propertyId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("Informe o nome.");
      return;
    }
    if (!isValidContactEmail(form.email.trim().toLowerCase())) {
      setError("Informe um e-mail válido.");
      return;
    }
    setSaving(true);
    try {
      const isEdit = editingId != null;
      const url = isEdit
        ? `/api/properties/${propertyId}/contacts/${editingId}`
        : `/api/properties/${propertyId}/contacts`;
      const res = await apiFetch(url, {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          isDefault: isEdit
            ? form.isDefault
            : form.isDefault || contacts.length === 0,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          (data as { error?: string }).error ||
            (isEdit
              ? "Erro ao atualizar contato."
              : "Erro ao salvar contato.")
        );
        return;
      }
      closeForm();
      await load();
    } finally {
      setSaving(false);
    }
  };

  const setAsDefault = async (contactId: string) => {
    const res = await apiFetch(
      `/api/properties/${propertyId}/contacts/${contactId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isDefault: true }),
      }
    );
    if (!res.ok) {
      setError("Não foi possível definir o contato padrão.");
      return;
    }
    await load();
  };

  const removeContact = async () => {
    if (!pendingRemove) return;
    setRemoving(true);
    setError("");
    try {
      const res = await apiFetch(
        `/api/properties/${propertyId}/contacts/${pendingRemove.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setError(
          (data as { error?: string }).error || "Erro ao remover o contato."
        );
        return;
      }
      setPendingRemove(null);
      await load();
    } finally {
      setRemoving(false);
    }
  };

  return (
    <section className="mb-10">
      <div className="flex items-end justify-between gap-3 mb-4 flex-wrap">
        <div>
          <span className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
            Comunicação
          </span>
          <h2 className="text-2xl font-bold text-navy tracking-tight mt-1">
            Contatos
          </h2>
          <p className="text-xs text-text-soft mt-0.5">
            Gestores e interessados do empreendimento — usados ao preparar
            e-mails de relatórios.
          </p>
        </div>
        {!showForm && (
          <button
            type="button"
            onClick={openCreate}
            className="shrink-0 text-xs font-semibold text-brand-700 hover:text-brand-800 border border-brand-200 bg-brand-50/50 px-3 py-1.5 rounded-lg hover:bg-brand-50 transition-colors"
          >
            + Adicionar
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-bg-soft bg-white shadow-card p-4 md:p-5">
      <div className="mt-1">
        {loading ? (
          <p className="text-sm text-text-soft">Carregando contatos…</p>
        ) : (
          <>
            {contacts.length === 0 && !showForm && (
              <p className="text-sm text-text-soft mb-3">
                Nenhum contato cadastrado. Adicione o gestor do prédio para
                agilizar o envio de pendências.
              </p>
            )}

            {contacts.length > 0 && (
              <ul className="divide-y divide-bg-soft mb-4">
                {contacts.map((c) => (
                  <li
                    key={c.id}
                    className="py-3 flex items-start justify-between gap-3 flex-wrap"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-semibold text-navy truncate">
                          {c.name}
                        </p>
                        <span className="text-[10px] font-semibold uppercase tracking-wide text-brand-700 bg-brand-50 border border-brand-100 px-1.5 py-0.5 rounded-md">
                          {CONTACT_ROLE_LABELS[normalizeContactRole(c.role)]}
                        </span>
                        {c.isDefault && (
                          <span className="text-[10px] font-semibold uppercase tracking-wide text-navy bg-bg-soft px-1.5 py-0.5 rounded-md">
                            Padrão
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-text-soft mt-0.5 truncate">
                        {c.email}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="text-xs font-semibold text-brand-700 hover:underline"
                      >
                        Editar
                      </button>
                      {!c.isDefault && (
                        <button
                          type="button"
                          onClick={() => setAsDefault(c.id)}
                          className="text-xs font-semibold text-brand-700 hover:underline"
                        >
                          Tornar padrão
                        </button>
                      )}
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => setPendingRemove(c)}
                          className="text-xs font-semibold text-critical hover:underline"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {showForm && (
              <form
                onSubmit={handleSubmit}
                className="border-t border-bg-soft pt-4 space-y-3"
              >
                <p className="text-xs font-semibold text-navy">
                  {editingId ? "Editar contato" : "Novo contato"}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-semibold text-text-soft">
                      Nome
                    </span>
                    <input
                      value={form.name}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, name: e.target.value }))
                      }
                      className={inputClass}
                      placeholder="Maria Silva"
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-text-soft">
                      E-mail
                    </span>
                    <input
                      type="email"
                      value={form.email}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, email: e.target.value }))
                      }
                      className={inputClass}
                      placeholder="maria@empresa.com"
                      required
                    />
                  </label>
                  <label className="block">
                    <span className="text-xs font-semibold text-text-soft">
                      Papel
                    </span>
                    <select
                      value={form.role}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          role: e.target.value as ContactRole,
                        }))
                      }
                      className={inputClass}
                    >
                      {CONTACT_ROLES.map((r) => (
                        <option key={r} value={r}>
                          {CONTACT_ROLE_LABELS[r]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-2 mt-6 text-sm text-graphite">
                    <input
                      type="checkbox"
                      checked={
                        editingId
                          ? form.isDefault
                          : form.isDefault || contacts.length === 0
                      }
                      disabled={!editingId && contacts.length === 0}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          isDefault: e.target.checked,
                        }))
                      }
                      className="rounded border-bg-soft text-brand-500 focus:ring-brand-400"
                    />
                    Pré-marcar ao preparar e-mail
                  </label>
                </div>
                {error && <p className="text-sm text-critical">{error}</p>}
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 rounded-xl text-sm font-medium text-white bg-brand-500 hover:bg-brand-600 shadow-brand transition-colors disabled:opacity-60"
                  >
                    {saving
                      ? "Salvando…"
                      : editingId
                        ? "Salvar alterações"
                        : "Salvar contato"}
                  </button>
                  <button
                    type="button"
                    onClick={closeForm}
                    className="px-4 py-2 rounded-xl text-sm font-medium text-text-soft hover:bg-bg-soft transition-colors"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}

            {error && !showForm && (
              <p className="text-sm text-critical mt-2">{error}</p>
            )}
          </>
        )}
      </div>
      </div>

      <ConfirmDialog
        open={pendingRemove != null}
        title="Remover contato?"
        description={
          pendingRemove
            ? `${pendingRemove.name} (${pendingRemove.email}) deixa de receber os e-mails deste empreendimento.`
            : undefined
        }
        confirmLabel="Remover"
        danger
        busy={removing}
        error={pendingRemove ? error : undefined}
        onConfirm={removeContact}
        onCancel={() => {
          if (!removing) {
            setPendingRemove(null);
            setError("");
          }
        }}
      />
    </section>
  );
}
