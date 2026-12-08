"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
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
  ATA_MEETING_TYPES,
  normalizeAtaMeetingType,
  type AtaMeetingType,
} from "@/lib/propertyAtas";
import { uploadFileForProperty } from "@/lib/uploadClient";

interface AtaRow {
  id: string;
  title: string;
  meetingType: string;
  meetingDate: string;
  notes: string;
  fileUrl: string;
  fileName: string;
  fileType: string;
  createdAt: string;
  uploadedBy: { id: string; name: string };
}

type TypeFilter = "all" | AtaMeetingType;

export default function PropertyAtasPage() {
  const router = useRouter();
  const params = useParams();
  const propertyId = params.id as string;

  const sessionRole = getSessionUser()?.currentOrgRole;
  const isAdmin = sessionRole === "OWNER" || sessionRole === "ADMIN";

  const [propertyName, setPropertyName] = useState("");
  const [atas, setAtas] = useState<AtaRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState("");
  const [meetingType, setMeetingType] = useState<AtaMeetingType>("Assembleia");
  const [meetingDate, setMeetingDate] = useState("");
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<{
    url: string;
    name: string;
    type: string;
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [pendingDelete, setPendingDelete] = useState<AtaRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const load = async () => {
    const res = await apiFetch(`/api/properties/${propertyId}/atas`);
    if (!res.ok) {
      if (isUnauthorized(res)) {
        clearSession();
        router.replace("/login");
        return;
      }
      setLoadError("Não foi possível carregar as atas.");
      setLoading(false);
      return;
    }
    const data = await res.json();
    setPropertyName(data.property?.name || "");
    setAtas(data.atas || []);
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

  const typeCounts = useMemo(() => {
    const map: Record<string, number> = { all: atas.length };
    for (const t of ATA_MEETING_TYPES) map[t] = 0;
    for (const a of atas) {
      const t = normalizeAtaMeetingType(a.meetingType);
      map[t] = (map[t] || 0) + 1;
    }
    return map;
  }, [atas]);

  const visible = useMemo(() => {
    if (typeFilter === "all") return atas;
    return atas.filter(
      (a) => normalizeAtaMeetingType(a.meetingType) === typeFilter
    );
  }, [atas, typeFilter]);

  const resetForm = () => {
    setShowForm(false);
    setTitle("");
    setMeetingType("Assembleia");
    setMeetingDate("");
    setNotes("");
    setFile(null);
    setError("");
  };

  const openForm = () => {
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
      setError("Envie o arquivo da ata.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await apiFetch(`/api/properties/${propertyId}/atas`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          meetingType,
          meetingDate,
          notes,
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
      setAtas((prev) => [data as AtaRow, ...prev]);
      resetForm();
    } catch {
      setError("Erro ao salvar a ata.");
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
        `/api/properties/${propertyId}/atas/${pendingDelete.id}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        setDeleteError("Erro ao excluir a ata.");
        return;
      }
      setAtas((prev) => prev.filter((a) => a.id !== pendingDelete.id));
      setPendingDelete(null);
    } finally {
      setDeleting(false);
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
          <span className="text-text font-medium">Atas</span>
        </nav>

        <div className="flex items-end justify-between gap-4 flex-wrap mb-6">
          <div>
            <Eyebrow tone="brand">Empreendimento</Eyebrow>
            <h1 className="text-2xl font-bold text-navy tracking-tight mt-1">
              Atas de reunião
            </h1>
            <p className="text-sm text-text-soft mt-1">
              Assembleias, conselho e demais registros oficiais do
              empreendimento.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (showForm ? resetForm() : openForm())}
            className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand"
          >
            {showForm ? "Cancelar" : "Nova ata"}
          </button>
        </div>

        {loadError && (
          <p className="text-sm text-critical bg-red-50 border border-red-200 rounded-xl px-3 py-2 mb-6">
            {loadError}
          </p>
        )}

        {showForm && (
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-bg-soft rounded-2xl shadow-card p-5 md:p-6 mb-6 space-y-4"
          >
            <h2 className="text-sm font-semibold text-navy">Cadastrar ata</h2>
            {error && (
              <div className="text-sm text-critical bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {error}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block">
                <span className="text-xs font-medium text-text-soft">Tipo *</span>
                <select
                  value={meetingType}
                  onChange={(e) =>
                    setMeetingType(
                      normalizeAtaMeetingType(e.target.value)
                    )
                  }
                  className="mt-1 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  {ATA_MEETING_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block">
                <span className="text-xs font-medium text-text-soft">
                  Data da reunião *
                </span>
                <BrDateInput
                  value={meetingDate}
                  onChange={setMeetingDate}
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
                placeholder="Ex.: Assembleia Geral Ordinária 2026"
                required
                className="mt-1 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
              />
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
                {saving ? "Salvando…" : "Salvar ata"}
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

        {/* Filtro por tipo */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTypeFilter("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 ease-brand ${
              typeFilter === "all"
                ? "bg-navy text-white"
                : "bg-white border border-bg-soft text-text-soft hover:border-brand-300"
            }`}
          >
            Todas ({typeCounts.all})
          </button>
          {ATA_MEETING_TYPES.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-300 ease-brand ${
                typeFilter === t
                  ? "bg-navy text-white"
                  : "bg-white border border-bg-soft text-text-soft hover:border-brand-300"
              }`}
            >
              {t} ({typeCounts[t]})
            </button>
          ))}
        </div>

        {visible.length === 0 ? (
          <div className="rounded-2xl border border-bg-soft bg-white shadow-card p-6 text-center">
            <p className="text-sm text-text-soft italic">
              Nenhuma ata encontrada
              {typeFilter !== "all" ? " deste tipo." : " ainda."}
            </p>
          </div>
        ) : (
          <ul className="space-y-2">
            {visible.map((ata) => (
              <li
                key={ata.id}
                className="rounded-2xl border border-bg-soft bg-white shadow-card px-4 py-3 flex items-center gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-navy truncate">
                    {ata.title}
                  </p>
                  <p className="text-xs text-text-soft mt-0.5">
                    {normalizeAtaMeetingType(ata.meetingType)} ·{" "}
                    {formatDateBR(ata.meetingDate)} · {ata.fileName} ·
                    enviado por {ata.uploadedBy.name}
                    {ata.notes ? ` · ${ata.notes}` : ""}
                  </p>
                </div>
                <a
                  href={ata.fileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={ata.fileName}
                  className="shrink-0 text-xs font-semibold text-brand-700 hover:text-brand-800"
                >
                  Baixar
                </a>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => setPendingDelete(ata)}
                    className="shrink-0 text-xs font-semibold text-critical hover:underline"
                  >
                    Excluir
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </Container>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Excluir ata?"
        description={
          pendingDelete
            ? `"${pendingDelete.title}" será removida permanentemente, junto com o arquivo.`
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
