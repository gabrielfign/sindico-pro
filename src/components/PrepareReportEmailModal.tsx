"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/authClient";
import {
  CONTACT_ROLE_LABELS,
  isValidContactEmail,
  normalizeContactRole,
} from "@/lib/propertyContacts";
import type { PropertyContactRow } from "@/components/PropertyContactsPanel";
import { buildMailtoUrl, type BuiltEmail } from "@/lib/reportEmail";
import {
  MAX_MAIL_ATTACHMENT_BYTES,
  MAX_MAIL_ATTACHMENTS_COUNT,
  MAX_MAIL_ATTACHMENTS_TOTAL_BYTES,
} from "@/lib/mailLimits";
import {
  appendShareLinkToBody,
  stripShareLinkFromBody,
  type ReportShareFilters,
  type ReportShareSnapshot,
  type ReportShareType,
} from "@/lib/reportShare";

export interface ReportShareContext {
  reportType: ReportShareType;
  filters: ReportShareFilters;
  /** Monta o snapshot no momento da criação do link (filtros atuais da tela). */
  buildSnapshot: () => ReportShareSnapshot;
}

export interface PrepareReportEmailModalProps {
  open: boolean;
  onClose: () => void;
  propertyId: string;
  /** Eyebrow acima do título (ex.: "Pendências", "Relatório de esforço"). */
  eyebrow?: string;
  /** Monta assunto/corpo iniciais; recalcula quando open/deps mudam via buildEmail. */
  buildEmail: () => BuiltEmail;
  senderName?: string;
  /** Hint opcional sobre anexos (ex.: o que faz sentido anexar neste fluxo). */
  pdfHint?: string;
  /** Contatos opcionais (se omitido, carrega via API do empreendimento). */
  contacts?: PropertyContactRow[];
  /**
   * Quando informado, exibe toggle "Incluir link do relatório no corpo"
   * e cria o share link via API (snapshot + filtros da tela).
   */
  shareContext?: ReportShareContext;
}

type PendingAttachment = {
  id: string;
  name: string;
  contentType: string;
  contentBase64: string;
  size: number;
};

type SendPhase = "idle" | "sending" | "success";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== "string") {
        reject(new Error("Falha ao ler arquivo."));
        return;
      }
      const comma = result.indexOf(",");
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(reader.error || new Error("Falha ao ler arquivo."));
    reader.readAsDataURL(file);
  });
}

function parseExtraEmails(raw: string): { emails: string[]; invalid: string[] } {
  const parts = raw
    .split(/[,;\s]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const emails: string[] = [];
  const invalid: string[] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    if (!isValidContactEmail(p)) {
      invalid.push(p);
      continue;
    }
    if (seen.has(p)) continue;
    seen.add(p);
    emails.push(p);
  }
  return { emails, invalid };
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Modal reutilizável: destinatários (contatos + e-mails livres) → revisar
 * assunto/corpo → anexos → envio real via Resend (remetente fixo, Reply-To
 * = usuário logado — D2), com fallback mailto.
 */
export default function PrepareReportEmailModal({
  open,
  onClose,
  propertyId,
  eyebrow = "Relatório",
  buildEmail,
  pdfHint = "Você pode anexar arquivos antes de enviar.",
  contacts: contactsProp,
  shareContext,
}: PrepareReportEmailModalProps) {
  const [contacts, setContacts] = useState<PropertyContactRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [extraEmail, setExtraEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [attachments, setAttachments] = useState<PendingAttachment[]>([]);
  const [sendPhase, setSendPhase] = useState<SendPhase>("idle");
  const [includeShareLink, setIncludeShareLink] = useState(true);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [shareCreating, setShareCreating] = useState(false);
  const [shareError, setShareError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const shareCreatedForOpen = useRef(false);

  const draft = useMemo(() => buildEmail(), [buildEmail]);
  const useExternalContacts = contactsProp !== undefined;
  const canShare = Boolean(shareContext);

  const createShareLink = useCallback(async (): Promise<string | null> => {
    if (!shareContext) return null;
    setShareCreating(true);
    setShareError("");
    try {
      const snapshot = shareContext.buildSnapshot();
      const res = await apiFetch("/api/report-shares", {
        method: "POST",
        body: JSON.stringify({
          propertyId,
          reportType: shareContext.reportType,
          filterJson: shareContext.filters,
          snapshot,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.url) {
        setShareError(
          data.error || "Não foi possível criar o link do relatório."
        );
        return null;
      }
      setShareUrl(data.url);
      return data.url;
    } catch {
      setShareError("Falha de rede ao criar o link do relatório.");
      return null;
    } finally {
      setShareCreating(false);
    }
  }, [shareContext, propertyId]);

  useEffect(() => {
    if (!open) {
      shareCreatedForOpen.current = false;
      return;
    }
    setSubject(draft.subject);
    setBody(draft.body);
    setExtraEmail("");
    setError("");
    setAttachments([]);
    setSendPhase("idle");
    setIncludeShareLink(canShare);
    setShareUrl(null);
    setShareError("");

    if (useExternalContacts) {
      const list = contactsProp || [];
      setContacts(list);
      const pre = new Set<string>();
      for (const c of list) {
        if (c.isDefault) pre.add(c.id);
      }
      if (pre.size === 0 && list.length === 1) pre.add(list[0].id);
      setSelectedIds(pre);
      setLoading(false);
    } else {
      setLoading(true);
      apiFetch(`/api/properties/${propertyId}/contacts`)
        .then((res) => (res.ok ? res.json() : Promise.reject()))
        .then((data) => {
          const list: PropertyContactRow[] = data.contacts || [];
          setContacts(list);
          const pre = new Set<string>();
          for (const c of list) {
            if (c.isDefault) pre.add(c.id);
          }
          if (pre.size === 0 && list.length === 1) pre.add(list[0].id);
          setSelectedIds(pre);
        })
        .catch(() => {
          setContacts([]);
          setSelectedIds(new Set());
          setError("Não foi possível carregar os contatos do empreendimento.");
        })
        .finally(() => setLoading(false));
    }

    if (canShare && !shareCreatedForOpen.current) {
      shareCreatedForOpen.current = true;
      void createShareLink().then((url) => {
        if (url) {
          setBody((prev) => appendShareLinkToBody(prev || draft.body, url));
        }
      });
    }
  }, [
    open,
    propertyId,
    draft.subject,
    draft.body,
    useExternalContacts,
    contactsProp,
    canShare,
    createShareLink,
  ]);

  if (!open) return null;

  const attachmentTotal = attachments.reduce((sum, a) => sum + a.size, 0);

  const collectRecipients = (): string[] | null => {
    const emails = contacts
      .filter((c) => selectedIds.has(c.id))
      .map((c) => c.email.trim().toLowerCase());
    const { emails: extras, invalid } = parseExtraEmails(extraEmail);
    if (invalid.length > 0) {
      setError(`E-mail inválido: ${invalid[0]}`);
      return null;
    }
    const unique = Array.from(new Set([...emails, ...extras]));
    if (unique.length === 0) {
      setError("Selecione ao menos um destinatário ou informe outro e-mail.");
      return null;
    }
    return unique;
  };

  const toggle = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleShareToggle = async (next: boolean) => {
    setIncludeShareLink(next);
    setShareError("");
    if (!next) {
      setBody((prev) => stripShareLinkFromBody(prev));
      return;
    }
    let url = shareUrl;
    if (!url) {
      url = await createShareLink();
    }
    if (url) {
      setBody((prev) => appendShareLinkToBody(prev, url!));
    }
  };

  /** Garante link criado; retorna a URL (ou null se falhou / desligado). */
  const ensureShareUrl = async (): Promise<string | null | undefined> => {
    if (!canShare || !includeShareLink) return undefined;
    if (shareUrl) return shareUrl;
    return createShareLink();
  };

  const addFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError("");
    const next = [...attachments];
    for (const file of Array.from(files)) {
      if (next.length >= MAX_MAIL_ATTACHMENTS_COUNT) {
        setError(`No máximo ${MAX_MAIL_ATTACHMENTS_COUNT} anexos.`);
        break;
      }
      if (file.size > MAX_MAIL_ATTACHMENT_BYTES) {
        setError(
          `"${file.name}" excede ${formatBytes(MAX_MAIL_ATTACHMENT_BYTES)}.`
        );
        continue;
      }
      const running = next.reduce((s, a) => s + a.size, 0) + file.size;
      if (running > MAX_MAIL_ATTACHMENTS_TOTAL_BYTES) {
        setError(
          `Anexos somam mais de ${formatBytes(MAX_MAIL_ATTACHMENTS_TOTAL_BYTES)} (limite do envio).`
        );
        break;
      }
      try {
        const contentBase64 = await fileToBase64(file);
        next.push({
          id: `${file.name}-${file.size}-${file.lastModified}-${Math.random().toString(36).slice(2, 8)}`,
          name: file.name,
          contentType: file.type || "application/octet-stream",
          contentBase64,
          size: file.size,
        });
      } catch {
        setError(`Não foi possível ler "${file.name}".`);
      }
    }
    setAttachments(next);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSend = async () => {
    setError("");
    if (sendPhase === "success") return;

    const unique = collectRecipients();
    if (!unique) return;

    const ensuredUrl = await ensureShareUrl();
    if (canShare && includeShareLink && !ensuredUrl) {
      setError(
        shareError ||
          "Não foi possível incluir o link do relatório. Desative o toggle ou tente de novo."
      );
      return;
    }

    let finalBody = body;
    if (canShare && includeShareLink && ensuredUrl) {
      finalBody = appendShareLinkToBody(
        stripShareLinkFromBody(body),
        ensuredUrl
      );
      setBody(finalBody);
    } else if (canShare && !includeShareLink) {
      finalBody = stripShareLinkFromBody(body);
    }

    if (!subject.trim() || !finalBody.trim()) {
      setError("Assunto e corpo não podem ficar vazios.");
      return;
    }

    setSendPhase("sending");
    try {
      const res = await apiFetch("/api/me/mail/send", {
        method: "POST",
        body: JSON.stringify({
          to: unique,
          subject: subject.trim(),
          body: finalBody.trim(),
          bodyContentType: "Text",
          attachments: attachments.map((a) => ({
            name: a.name,
            contentType: a.contentType,
            contentBase64: a.contentBase64,
          })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
        code?: string;
        message?: string;
      };

      if (res.ok && data.ok) {
        setSendPhase("success");
        return;
      }

      setSendPhase("idle");
      setError(
        data.error ||
          (res.status === 413
            ? "Anexos grandes demais para o envio."
            : "Não foi possível enviar o e-mail.")
      );
    } catch {
      setSendPhase("idle");
      setError("Algo não saiu como esperado. Nada foi perdido — tente novamente em um instante.");
    }
  };

  const handleMailtoFallback = async () => {
    setError("");
    const unique = collectRecipients();
    if (!unique) return;

    const ensuredUrl = await ensureShareUrl();
    if (canShare && includeShareLink && !ensuredUrl) {
      setError(
        shareError ||
          "Não foi possível incluir o link do relatório. Desative o toggle ou tente de novo."
      );
      return;
    }

    let finalBody = body;
    if (canShare && includeShareLink && ensuredUrl) {
      finalBody = appendShareLinkToBody(
        stripShareLinkFromBody(body),
        ensuredUrl
      );
      setBody(finalBody);
    } else if (canShare && !includeShareLink) {
      finalBody = stripShareLinkFromBody(body);
    }

    if (!subject.trim() || !finalBody.trim()) {
      setError("Assunto e corpo não podem ficar vazios.");
      return;
    }
    const mailto = buildMailtoUrl({
      to: unique,
      subject: subject.trim(),
      body: finalBody.trim(),
    });
    window.location.href = mailto;
  };

  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prepare-email-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-navy/40 backdrop-blur-[2px]"
        aria-label="Fechar"
        onClick={onClose}
        disabled={sendPhase === "sending"}
      />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-card border border-bg-soft max-h-[90vh] overflow-y-auto">
        <div className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
                {eyebrow}
              </p>
              <h2
                id="prepare-email-title"
                className="text-xl font-bold text-navy mt-1"
              >
                Preparar e-mail
              </h2>
              <p className="text-xs text-text-soft mt-1">
                Escolha os destinatários, revise o texto e envie pelo Sindico
                Pro. {pdfHint}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={sendPhase === "sending"}
              className="text-text-soft hover:text-navy text-sm font-semibold disabled:opacity-50"
            >
              Fechar
            </button>
          </div>

          {sendPhase === "success" ? (
            <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-8 text-center space-y-3">
              <div
                className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand-500 text-white"
                aria-hidden
              >
                <svg
                  className="h-6 w-6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2.5}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
              </div>
              <p className="text-base font-bold text-navy">E-mail enviado</p>
              <p className="text-sm text-text-soft">
                A mensagem foi enviada pelo Parecer.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-xl transition-colors"
              >
                Fechar
              </button>
            </div>
          ) : (
            <>
              {loading ? (
                <p className="text-sm text-text-soft">Carregando contatos…</p>
              ) : (
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-text-soft uppercase tracking-wide">
                    Destinatários
                  </p>
                  {contacts.length === 0 ? (
                    <p className="text-sm text-text-soft">
                      Nenhum contato cadastrado. Cadastre na ficha do
                      empreendimento ou use o campo abaixo.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {contacts.map((c) => (
                        <li key={c.id}>
                          <label className="flex items-start gap-3 p-3 rounded-xl border border-bg-soft hover:border-brand-200 cursor-pointer transition-all duration-300 ease-brand">
                            <input
                              type="checkbox"
                              checked={selectedIds.has(c.id)}
                              onChange={() => toggle(c.id)}
                              className="mt-0.5 rounded border-bg-soft text-brand-500 focus:ring-brand-400"
                            />
                            <span className="min-w-0">
                              <span className="block text-sm font-semibold text-navy">
                                {c.name}
                                <span className="ml-2 text-[10px] font-semibold uppercase text-brand-700">
                                  {CONTACT_ROLE_LABELS[normalizeContactRole(c.role)]}
                                </span>
                              </span>
                              <span className="block text-xs text-text-soft truncate">
                                {c.email}
                              </span>
                            </span>
                          </label>
                        </li>
                      ))}
                    </ul>
                  )}
                  <label className="block pt-1">
                    <span className="text-xs font-semibold text-text-soft">
                      Outros e-mails (opcional, separados por vírgula)
                    </span>
                    <input
                      type="text"
                      value={extraEmail}
                      onChange={(e) => setExtraEmail(e.target.value)}
                      placeholder="outro@empresa.com, equipe@empresa.com"
                      className="mt-1 w-full px-3 py-2 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    />
                  </label>
                </div>
              )}

              <label className="block">
                <span className="text-xs font-semibold text-text-soft">
                  Assunto
                </span>
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="mt-1 w-full px-3 py-2 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                />
              </label>

              {canShare && (
                <div className="rounded-xl border border-bg-soft bg-bg-soft/40 px-3 py-3 space-y-2">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeShareLink}
                      onChange={(e) => void handleShareToggle(e.target.checked)}
                      disabled={shareCreating || sendPhase === "sending"}
                      className="mt-0.5 rounded border-bg-soft text-brand-500 focus:ring-brand-400"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-navy">
                        Incluir link do relatório no corpo
                      </span>
                      <span className="block text-xs text-text-soft mt-0.5">
                        Snapshot das opções atuais da tela · válido por 5 dias ·
                        sem login para o destinatário.
                      </span>
                    </span>
                  </label>
                  {shareCreating && (
                    <p className="text-xs text-text-soft pl-7">
                      Gerando link…
                    </p>
                  )}
                  {shareUrl && includeShareLink && !shareCreating && (
                    <p className="text-[11px] text-brand-700 break-all pl-7">
                      {shareUrl}
                    </p>
                  )}
                  {shareError && (
                    <p className="text-xs text-critical pl-7">{shareError}</p>
                  )}
                </div>
              )}

              <label className="block">
                <span className="text-xs font-semibold text-text-soft">
                  Corpo (editável)
                </span>
                <textarea
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={10}
                  className="mt-1 w-full px-3 py-2 border border-bg-soft rounded-xl text-sm font-mono leading-relaxed focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                />
              </label>

              <div className="space-y-2">
                <p className="text-xs font-semibold text-text-soft uppercase tracking-wide">
                  Anexos
                </p>
                <p className="text-xs text-text-soft">
                  Até {MAX_MAIL_ATTACHMENTS_COUNT} arquivos · máx.{" "}
                  {formatBytes(MAX_MAIL_ATTACHMENT_BYTES)} cada · total{" "}
                  {formatBytes(MAX_MAIL_ATTACHMENTS_TOTAL_BYTES)}.
                </p>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={sendPhase === "sending"}
                  className="text-sm font-semibold text-brand-700 hover:text-brand-800 border border-brand-200 hover:border-brand-300 rounded-xl px-3 py-1.5 disabled:opacity-50 transition-colors"
                >
                  Anexar arquivos
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  className="hidden"
                  onChange={(e) => void addFiles(e.target.files)}
                />

                {attachments.length > 0 && (
                  <ul className="space-y-1.5">
                    {attachments.map((a) => (
                      <li
                        key={a.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-bg-soft px-3 py-2"
                      >
                        <span className="min-w-0 truncate text-sm text-navy">
                          {a.name}
                          <span className="ml-2 text-xs text-text-soft tabular-nums">
                            {formatBytes(a.size)}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => removeAttachment(a.id)}
                          className="shrink-0 text-xs font-semibold text-text-soft hover:text-critical"
                          disabled={sendPhase === "sending"}
                        >
                          Remover
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
                {attachments.length > 0 && (
                  <p className="text-[11px] text-text-soft tabular-nums">
                    Total anexos: {formatBytes(attachmentTotal)}
                  </p>
                )}
              </div>

              {error && (
                <div className="rounded-xl border border-critical/30 bg-critical/5 px-3 py-2 space-y-1">
                  <p className="text-sm text-critical">{error}</p>

                </div>
              )}

              <div className="flex flex-col gap-3 pt-1">
                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    disabled={sendPhase === "sending"}
                    className="text-sm font-medium text-text-soft hover:text-navy px-4 py-2 rounded-xl disabled:opacity-50 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleSend()}
                    disabled={loading || sendPhase === "sending" || shareCreating}
                    className="bg-brand-600 hover:bg-brand-700 text-white text-sm font-semibold px-4 py-2 rounded-xl disabled:opacity-50 transition-colors"
                  >
                    {sendPhase === "sending" ? "Enviando…" : "Enviar"}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleMailtoFallback()}
                  disabled={sendPhase === "sending" || shareCreating}
                  className="text-center text-xs text-text-soft hover:text-brand-700 underline-offset-2 hover:underline disabled:opacity-50"
                >
                  Abrir no app de e-mail (mailto)
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
