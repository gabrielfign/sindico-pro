"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import Container from "@/components/ui/Container";
import Eyebrow from "@/components/ui/Eyebrow";
import BrDateInput from "@/components/BrDateInput";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  apiFetch,
  clearSession,
  getSessionUser,
  isUnauthorized,
} from "@/lib/authClient";
import { formatDateBR } from "@/lib/formatDate";
import {
  DOC_KIND_LABEL,
  DOC_VALIDITY_CONFIG,
  getDocValidityStatus,
  normalizeDocKind,
  summarizeDocsValidity,
  type DocKind,
  type DocValidityStatus,
} from "@/lib/propertyDocuments";
import { uploadFileForProperty } from "@/lib/uploadClient";

interface DocRow {
  id: string;
  kind: string;
  title: string;
  notes: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  validUntil: string | null;
  createdAt: string;
  uploadedBy: { id: string; name: string };
}

interface StorageFileItem {
  name: string;
  url: string;
  size: number | null;
  updatedAt: string | null;
}

type ValidityFilter = "all" | "VALID" | "DUE_SOON" | "EXPIRED";

const VALIDITY_TABS: Array<{ id: ValidityFilter; label: string }> = [
  { id: "all", label: "Todos" },
  { id: "VALID", label: "Vigentes" },
  { id: "DUE_SOON", label: "A vencer" },
  { id: "EXPIRED", label: "Vencidos" },
];

function formatSize(size: number | null): string {
  if (size == null) return "";
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function parseKindParam(raw: string | null): DocKind | null {
  if (raw === "document" || raw === "contract") return raw;
  return null;
}

function parseValidityParam(raw: string | null): ValidityFilter {
  if (raw === "VALID" || raw === "DUE_SOON" || raw === "EXPIRED") return raw;
  return "all";
}

export default function PropertyDocumentsPage() {
  const router = useRouter();
  const params = useParams();
  const searchParams = useSearchParams();
  const propertyId = params.id as string;

  const sessionRole = getSessionUser()?.currentOrgRole;
  const isAdmin = sessionRole === "OWNER" || sessionRole === "ADMIN";

  const [propertyName, setPropertyName] = useState("");
  const [docs, setDocs] = useState<DocRow[]>([]);
  const [files, setFiles] = useState<StorageFileItem[]>([]);
  const [folderUrl, setFolderUrl] = useState("");
  const [folderDraft, setFolderDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  // Abas: tipo (Documento/Contrato) × validade — como na origem.
  // A origem abre na aba Contrato quando não há ?kind=.
  const [tab, setTab] = useState<DocKind>(
    () => parseKindParam(searchParams.get("kind")) ?? "contract"
  );
  const [validityFilter, setValidityFilter] = useState<ValidityFilter>(() =>
    parseValidityParam(searchParams.get("validity"))
  );
  const [search, setSearch] = useState("");

  const [showForm, setShowForm] = useState(false);
  const [kind, setKind] = useState<DocKind>(tab);
  const [title, setTitle] = useState("");
  const [notes, setNotes] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [file, setFile] = useState<{
    url: string;
    name: string;
    type: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [pendingDelete, setPendingDelete] = useState<DocRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [savingFolder, setSavingFolder] = useState(false);
  const [folderError, setFolderError] = useState("");

  const load = async () => {
    const res = await apiFetch(`/api/properties/${propertyId}/documents`);
    if (!res.ok) {
      if (isUnauthorized(res)) {
        clearSession();
        router.replace("/login");
        return;
      }
      setLoadError("Não foi possível carregar os documentos.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setPropertyName(data.property?.name || "");
    setDocs(data.documents || []);
    setFiles(data.files || []);
    const url = data.property?.sharePointFolderUrl || "";
    setFolderUrl(url);
    setFolderDraft(url);
    setLoading(false);
  };

  useEffect(() => {
    if (!getSessionUser()) {
      router.push("/login");
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, router]);

  const tabItems = useMemo(
    () => docs.filter((d) => normalizeDocKind(d.kind) === tab),
    [docs, tab]
  );

  const validityCounts = useMemo(() => {
    const c = summarizeDocsValidity(tabItems);
    return { total: tabItems.length, ...c };
  }, [tabItems]);

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tabItems.filter((d) => {
      if (validityFilter !== "all") {
        const status: DocValidityStatus = getDocValidityStatus(d.validUntil);
        if (status !== validityFilter) return false;
      }
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.fileName.toLowerCase().includes(q) ||
        (d.notes || "").toLowerCase().includes(q)
      );
    });
  }, [tabItems, validityFilter, search]);

  const countsByValidity = useMemo(() => {
    const c = validityCounts;
    return { all: c.total, VALID: c.valid, DUE_SOON: c.dueSoon, EXPIRED: c.expired };
  }, [validityCounts]);

  const resetForm = () => {
    setTitle("");
    setNotes("");
    setValidUntil("");
    setFile(null);
    setKind(tab);
    setShowForm(false);
    setError("");
  };

  const openForm = () => {
    setKind(tab);
    setShowForm(true);
    setError("");
  };

  const handleUpload = async (filesList: FileList | null) => {
    if (!filesList || filesList.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const uploaded = await uploadFileForProperty(filesList[0], propertyId);
      setFile({ url: uploaded.url, name: uploaded.name, type: uploaded.type });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Falha no upload.");
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!file) {
      setError("Envie o arquivo.");
      return;
    }
    if (!validUntil) {
      setError(
        kind === "contract"
          ? "Contrato precisa de data de vigência."
          : "Documento precisa de data de validade."
      );
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/documents`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          title,
          notes,
          validUntil,
          fileUrl: file.url,
          fileName: file.name,
          fileType: file.type,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Não foi possível salvar.");
        return;
      }
      setDocs((prev) => [data as DocRow, ...prev]);
      setTab(normalizeDocKind((data as DocRow).kind));
      resetForm();
      void load();
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await apiFetch(
        `/api/properties/${propertyId}/documents/${pendingDelete.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setDeleteError("Erro ao excluir o item.");
        return;
      }
      setDocs((prev) => prev.filter((d) => d.id !== pendingDelete.id));
      setPendingDelete(null);
      void load();
    } finally {
      setDeleting(false);
    }
  };

  /** Salva o link externo da pasta (campo do form do imóvel, via PATCH). */
  const handleSaveFolder = async () => {
    setSavingFolder(true);
    setFolderError("");
    try {
      const res = await apiFetch(`/api/properties/${propertyId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sharePointFolderUrl: folderDraft.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFolderError(data.error || "Não foi possível salvar a pasta.");
        return;
      }
      setFolderUrl(folderDraft.trim());
    } catch {
      setFolderError("Erro de conexão ao salvar a pasta.");
    } finally {
      setSavingFolder(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-bg">
        <Navbar />
        <Container as="main" className="py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-bg-soft rounded w-1/3" />
            <div className="h-40 bg-bg-soft rounded-2xl" />
          </div>
        </Container>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <Container as="main" className="py-6 md:py-8">
        <nav className="flex items-center gap-2 text-sm text-text-soft mb-6">
          <Link href="/dashboard" className="hover:text-brand-700 transition-colors">
            Dashboard
          </Link>
          <span>/</span>
          <Link
            href={`/empreendimentos/${propertyId}`}
            className="hover:text-brand-700 transition-colors"
          >
            {propertyName || "Empreendimento"}
          </Link>
          <span>/</span>
          <span className="text-text font-medium">Documentos</span>
        </nav>

        <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
          <div>
            <Eyebrow tone="brand">Empreendimento</Eyebrow>
            <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
              Documentos &amp; contratos
            </h1>
            <p className="text-sm text-text-soft mt-1">
              Contratos e documentos do empreendimento, com controle de
              validade.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (showForm ? resetForm() : openForm())}
            className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand"
          >
            {showForm ? "Cancelar" : "Adicionar"}
          </button>
        </div>

        {loadError && (
          <p className="text-sm text-critical bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-6">
            {loadError}
          </p>
        )}

        {/* Pasta de arquivos do imóvel (substituto da pasta SharePoint — D1/D3) */}
        <section className="rounded-2xl border border-bg-soft bg-white shadow-card p-4 mb-5 space-y-3">
          <div>
            <Eyebrow tone="brand">Pasta de arquivos</Eyebrow>
            <p className="text-sm text-text-soft mt-1">
              Todos os arquivos deste empreendimento ficam no armazenamento do
              Sindico Pro (documentos, atas e demais uploads). O link abaixo é
              opcional, para uma pasta externa — por exemplo, uma pasta
              compartilhada do condomínio.
            </p>
          </div>
          {isAdmin ? (
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                value={folderDraft}
                onChange={(e) => setFolderDraft(e.target.value)}
                placeholder="Cole o link da pasta externa deste empreendimento (opcional)"
                className="flex-1 px-4 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              />
              <button
                type="button"
                onClick={() => void handleSaveFolder()}
                disabled={savingFolder}
                className="inline-flex items-center justify-center border border-bg-soft text-navy hover:border-brand-300 hover:text-brand-700 text-sm font-medium px-5 py-2.5 rounded-xl transition-all duration-300 ease-brand disabled:opacity-50"
              >
                {savingFolder ? "Salvando…" : "Salvar pasta"}
              </button>
            </div>
          ) : folderUrl ? (
            <a
              href={folderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-brand-700 hover:underline break-all"
            >
              Abrir pasta externa ↗
            </a>
          ) : null}
          {folderError && (
            <p className="text-xs text-critical">{folderError}</p>
          )}
          {files.length > 0 ? (
            <ul className="divide-y divide-bg-soft border border-bg-soft rounded-xl overflow-hidden">
              {files.map((f) => (
                <li
                  key={f.url}
                  className="px-3 py-2 flex items-center justify-between gap-2 bg-white text-sm"
                >
                  <span className="truncate text-navy">{f.name}</span>
                  <span className="flex items-center gap-3 shrink-0">
                    {f.size != null && (
                      <span className="text-xs text-text-muted">
                        {formatSize(f.size)}
                      </span>
                    )}
                    <a
                      href={f.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={f.name}
                      className="text-xs font-semibold text-brand-700 hover:text-brand-800"
                    >
                      Baixar
                    </a>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-xs text-text-muted">
              Nenhum arquivo enviado ainda para este empreendimento.
            </p>
          )}
        </section>

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-bg-soft rounded-2xl shadow-card p-5 md:p-6 mb-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-navy">Novo item</h2>
            {error && (
              <div className="text-sm text-critical bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-text-soft">Tipo</span>
                <select
                  value={kind}
                  onChange={(e) => setKind(normalizeDocKind(e.target.value))}
                  className="mt-1 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <option value="document">Documento</option>
                  <option value="contract">Contrato</option>
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-soft">
                  Validade / vigência *
                </span>
                <BrDateInput
                  value={validUntil}
                  onChange={setValidUntil}
                  required
                  className="mt-1 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                />
              </label>
            </div>
            <label className="block">
              <span className="text-xs font-medium text-text-soft">Título *</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={160}
                placeholder="O que é este documento/contrato?"
                required
                className="mt-1 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              />
              <span className="text-[11px] text-text-muted">
                {title.length}/160 caracteres
              </span>
            </label>
            <label className="block">
              <span className="text-xs font-medium text-text-soft">Notas</span>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                className="mt-1 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              />
            </label>
            <div>
              <span className="text-xs font-medium text-text-soft">
                Arquivo *
              </span>
              <label className="mt-1 flex items-center gap-3 px-3 py-2.5 border border-dashed border-bg-soft rounded-xl text-sm cursor-pointer hover:border-brand-300">
                <span className="font-medium text-brand-700">
                  {uploading
                    ? "Enviando…"
                    : file
                      ? file.name
                      : "Escolher arquivo"}
                </span>
                <span className="text-xs text-text-muted">
                  PDF, Word ou imagem · até 50 MB (acima de 4 MB o envio é
                  direto ao armazenamento)
                </span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,.gif,.mp4,.mov"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => void handleUpload(e.target.files)}
                />
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving || uploading || !file}
                className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl transition-all duration-300 ease-brand disabled:opacity-50"
              >
                {saving ? "Salvando…" : "Salvar"}
              </button>
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-2 bg-white border border-bg-soft text-sm font-medium text-navy px-5 py-2.5 rounded-xl hover:border-brand-300 transition-all duration-300 ease-brand"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Abas por tipo */}
        <div className="flex gap-2 mb-4">
          {(["contract", "document"] as DocKind[]).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => {
                setTab(k);
                setKind(k);
              }}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all duration-300 ease-brand ${
                tab === k
                  ? "bg-brand-500 text-white shadow-brand"
                  : "bg-white border border-bg-soft text-text-soft hover:border-brand-300"
              }`}
            >
              {DOC_KIND_LABEL[k]} (
              {docs.filter((d) => normalizeDocKind(d.kind) === k).length})
            </button>
          ))}
        </div>

        {/* Filtros por validade + busca */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {VALIDITY_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setValidityFilter(t.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 ease-brand ${
                validityFilter === t.id
                  ? "bg-navy text-white"
                  : "bg-white border border-bg-soft text-text-soft hover:border-brand-300"
              }`}
            >
              {t.label} ({countsByValidity[t.id]})
            </button>
          ))}
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, arquivo ou nota…"
            className="flex-1 min-w-52 px-3 py-1.5 border border-bg-soft rounded-lg text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 bg-white"
          />
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-bg-soft bg-white shadow-card p-6 text-center">
            <p className="text-sm text-text-soft italic">
              Nenhum {DOC_KIND_LABEL[tab].toLowerCase()} encontrado
              {validityFilter !== "all" || search
                ? " com estes filtros."
                : " ainda."}
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {visible.map((doc) => {
              const status = getDocValidityStatus(doc.validUntil);
              const cfg = DOC_VALIDITY_CONFIG[status];
              return (
                <li
                  key={doc.id}
                  className="rounded-2xl border border-bg-soft bg-white shadow-card px-4 py-3 flex items-center gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-navy truncate">
                      {doc.title}
                    </p>
                    <p className="text-xs text-text-soft mt-0.5">
                      {doc.fileName} · enviado por {doc.uploadedBy.name}
                      {doc.notes ? ` · ${doc.notes}` : ""}
                    </p>
                  </div>
                  <span
                    className={`shrink-0 text-[11px] font-semibold px-2 py-1 rounded-full ${cfg.bgClass} ${cfg.textClass}`}
                  >
                    {cfg.label}
                    {doc.validUntil
                      ? ` · ${formatDateBR(doc.validUntil)}`
                      : ""}
                  </span>
                  <a
                    href={doc.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    download={doc.fileName}
                    className="shrink-0 text-xs font-semibold text-brand-700 hover:text-brand-800"
                  >
                    Baixar
                  </a>
                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setPendingDelete(doc)}
                      className="shrink-0 text-xs font-semibold text-critical hover:underline"
                    >
                      Excluir
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </Container>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir item?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" será removido permanentemente, junto com o arquivo.`
            : undefined
        }
        confirmLabel="Excluir"
        danger
        busy={deleting}
        error={deleteError || undefined}
        onConfirm={() => void handleDelete()}
        onCancel={() => {
          if (!deleting) {
            setPendingDelete(null);
            setDeleteError("");
          }
        }}
      />
    </div>
  );
}
