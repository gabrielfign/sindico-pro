"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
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

type TypeFilter = "all" | DocKind;

type SortId = "recent" | "oldest" | "title";

const SORT_OPTIONS: Array<{ id: SortId; label: string }> = [
  { id: "recent", label: "Mais recentes" },
  { id: "oldest", label: "Mais antigos" },
  { id: "title", label: "Título (A–Z)" },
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
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [sort, setSort] = useState<SortId>("recent");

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

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    // A aba governa o tipo, salvo quando o filtro "tipo" escolhe um tipo
    // específico (nesse caso a aba é sincronizada junto).
    const base =
      typeFilter === "all"
        ? tabItems
        : docs.filter((d) => normalizeDocKind(d.kind) === typeFilter);
    const filtered = base.filter((d) => {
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
    const sorted = [...filtered];
    if (sort === "oldest") {
      sorted.sort(
        (a, b) =>
          new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
      );
    } else if (sort === "title") {
      sorted.sort((a, b) => a.title.localeCompare(b.title, "pt-BR"));
    } else {
      sorted.sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return sorted;
  }, [docs, tabItems, typeFilter, validityFilter, search, sort]);

  const contractsCount = useMemo(
    () => docs.filter((d) => normalizeDocKind(d.kind) === "contract").length,
    [docs]
  );
  const documentsCount = useMemo(
    () => docs.filter((d) => normalizeDocKind(d.kind) === "document").length,
    [docs]
  );

  const clearFilters = () => {
    setSearch("");
    setTypeFilter("all");
    setValidityFilter("all");
    setSort("recent");
  };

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
        <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="animate-pulse space-y-4">
            <div className="h-8 bg-bg-soft rounded w-1/3" />
            <div className="h-40 bg-bg-soft rounded-2xl" />
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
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
              Documentos
            </h1>
          </div>
          <button
            type="button"
            onClick={() => (showForm ? resetForm() : openForm())}
            className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand"
          >
            {showForm ? "Cancelar" : "Enviar documento"}
          </button>
        </div>

        <div className="flex items-center gap-3 flex-wrap mb-5 text-sm">
          <p className="text-text-soft">
            {contractsCount}{" "}
            {contractsCount === 1 ? "contrato" : "contratos"} ·{" "}
            {documentsCount}{" "}
            {documentsCount === 1 ? "documento" : "documentos"}
          </p>
          <button
            type="button"
            onClick={() => {
              setTab("document");
              setTypeFilter("document");
            }}
            className="text-sm font-semibold text-brand-700 hover:underline"
          >
            Ver documentos ({documentsCount})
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

        {/* Abas */}
        <div className="flex items-center gap-1 p-1 bg-bg-soft rounded-xl mb-5 w-full sm:w-auto">
          <TabButton
            active={tab === "contract"}
            onClick={() => {
              setTab("contract");
              setKind("contract");
              setTypeFilter("contract");
              setValidityFilter("all");
            }}
            label="Contratos"
            count={contractsCount}
          />
          <TabButton
            active={tab === "document"}
            onClick={() => {
              setTab("document");
              setKind("document");
              setTypeFilter("document");
              setValidityFilter("all");
            }}
            label="Documentos"
            count={documentsCount}
          />
        </div>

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

        {/* Filtros */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por título, arquivo ou nota…"
            className="flex-1 min-w-52 px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 bg-white"
          />
          <select
            value={typeFilter}
            onChange={(e) => {
              const v = e.target.value as TypeFilter;
              setTypeFilter(v);
              if (v !== "all") {
                setTab(v);
                setKind(v);
              }
            }}
            aria-label="Filtrar por tipo"
            className="px-3 py-2.5 border border-bg-soft rounded-xl text-sm text-text-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 bg-white"
          >
            <option value="all">Filtrar por tipo: Todos os tipos</option>
            <option value="contract">Filtrar por tipo: Contratos</option>
            <option value="document">Filtrar por tipo: Documentos</option>
          </select>
          <select
            value={validityFilter}
            onChange={(e) =>
              setValidityFilter(e.target.value as ValidityFilter)
            }
            aria-label="Filtrar por data"
            className="px-3 py-2.5 border border-bg-soft rounded-xl text-sm text-text-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 bg-white"
          >
            <option value="all">Filtrar por data: Todas as datas</option>
            <option value="VALID">Filtrar por data: Vigentes</option>
            <option value="DUE_SOON">Filtrar por data: A vencer</option>
            <option value="EXPIRED">Filtrar por data: Vencidos</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortId)}
            aria-label="Ordenar por"
            className="px-3 py-2.5 border border-bg-soft rounded-xl text-sm text-text-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 bg-white"
          >
            {SORT_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>
                Ordenar por: {o.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={clearFilters}
            className="px-3 py-2.5 text-sm font-medium text-text-soft hover:text-navy"
          >
            Limpar filtros
          </button>
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-bg-soft bg-white shadow-card p-6 text-center">
            <p className="text-sm text-text-soft italic">
              Nenhum {DOC_KIND_LABEL[tab].toLowerCase()} encontrado
              {validityFilter !== "all" ||
              search ||
              typeFilter !== "all" ||
              sort !== "recent"
                ? " com estes filtros."
                : " ainda."}
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {visible.map((doc) => {
              const status = getDocValidityStatus(doc.validUntil);
              const cfg = DOC_VALIDITY_CONFIG[status];
              const kind = normalizeDocKind(doc.kind);
              return (
                <li
                  key={doc.id}
                  className="bg-white border border-bg-soft rounded-2xl shadow-card p-4 md:p-5 hover:border-brand-200/60 transition-all duration-300 ease-brand"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 bg-bg-soft text-graphite"
                      aria-hidden
                    >
                      <FileIcon
                        kind={doc.fileType === "image" ? "image" : "doc"}
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-bold text-text">
                          {doc.title}
                        </h3>
                        <span className="text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-bg-soft text-text-muted">
                          {DOC_KIND_LABEL[kind]}
                        </span>
                        {status !== "NONE" && (
                          <span
                            className={`text-[10px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full ${cfg.bgClass} ${cfg.textClass}`}
                          >
                            {cfg.label}
                          </span>
                        )}
                      </div>
                      {doc.notes && (
                        <p className="text-xs text-text-soft mt-1 line-clamp-2">
                          {doc.notes}
                        </p>
                      )}
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-2 text-[11px] text-text-muted">
                        {doc.validUntil ? (
                          <span className={`font-semibold ${cfg.textClass}`}>
                            Validade {formatDateBR(doc.validUntil)}
                          </span>
                        ) : (
                          <span>Sem data de validade</span>
                        )}
                        <span>·</span>
                        <span className="truncate">{doc.fileName}</span>
                        <span>·</span>
                        <span>
                          por {doc.uploadedBy.name.split(" ")[0]} ·{" "}
                          {formatDateBR(doc.createdAt)}
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <a
                        href={doc.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        download={doc.fileName}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-3 py-1.5 rounded-lg transition-all duration-200 ease-out"
                      >
                        Baixar
                      </a>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => setPendingDelete(doc)}
                          className="text-xs font-semibold text-text-muted hover:text-critical px-2 py-1.5"
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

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

function TabButton({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 ease-out ${
        active
          ? "bg-white shadow-card text-navy"
          : "text-text-soft hover:text-graphite"
      }`}
    >
      {label}
      <span
        className={`text-[11px] tabular-nums px-1.5 py-0.5 rounded-full font-bold ${
          active ? "bg-brand-100 text-brand-700" : "bg-white/80 text-text-muted"
        }`}
      >
        {count}
      </span>
    </button>
  );
}

function FileIcon({ kind }: { kind: "doc" | "image" }) {
  if (kind === "image") {
    return (
      <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    );
  }
  return (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  );
}
