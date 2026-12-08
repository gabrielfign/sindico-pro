"use client";

import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  Suspense,
} from "react";
import { useRouter, useParams, useSearchParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import BrDateInput from "@/components/BrDateInput";
import AiReportAssistant from "@/components/AiReportAssistant";
import type { AiReportFillResult } from "@/lib/aiReportTypes";
import EffortChart from "@/components/EffortChart";
import ReportDemandPanel, {
  type ReportDemand,
} from "@/components/ReportDemandPanel";
import PrepareReportEmailModal, {
  type ReportShareContext,
} from "@/components/PrepareReportEmailModal";
import ReportSignature from "@/components/reports/ReportSignature";
import BrandMark from "@/components/BrandMark";
import Button from "@/components/ui/Button";
import {
  apiFetch,
  getSessionUser,
  type SessionUser,
} from "@/lib/authClient";
import { formatDateBR, parseDateOnly, toISODateLocal } from "@/lib/formatDate";
import { computeEffort } from "@/lib/effort";
import { exporterFromSession } from "@/lib/reportShare";
import {
  AGENDA_TAXONOMY,
  MEETING_SUBTYPES,
  REUNIAO_CHECKLIST_KEY,
  agendaItemKey,
  displayMeetingType,
} from "@/lib/agendaTaxonomy";
import {
  BRAND_REPORT_TYPES,
  printAsBrandPdf,
} from "@/lib/exportFileName";
import { buildVisitReportEmail } from "@/lib/reportEmail";
import { compressImageFile } from "@/lib/compressImage";
import {
  clearDraftById,
  createDraftId,
  emptyReportDraft,
  formatDraftSavedAt,
  listDraftsForProperty,
  loadDraftById,
  reportDraftHasContent,
  saveDraftById,
  type DraftIndexEntry,
  type ReportDraft,
  type StoredReportDraft,
} from "@/lib/reportDraft";

interface MediaFile {
  url: string;
  type: string;
  name: string;
  preview?: string;
}

interface AgendaItemInput {
  id?: string;
  groupName: string;
  category: string;
  description: string;
  dueDate: string | null;
}

interface MeetingActionInput {
  id?: string;
  category: string;
  description: string;
  dueDate: string | null;
}

const AGENDA_GROUPS = AGENDA_TAXONOMY;

const isReuniaoCategory = (groupName: string, category: string) =>
  groupName === "Gestão" && category === "Reunião";

export default function NewReportPage() {
  return (
    <Suspense fallback={<NewReportPageFallback />}>
      <NewReportPageContent />
    </Suspense>
  );
}

function NewReportPageFallback() {
  return (
    <div className="min-h-screen bg-bg">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3" />
          <div className="h-64 bg-gray-100 rounded-2xl" />
        </div>
      </main>
    </div>
  );
}

function NewReportPageContent() {
  const router = useRouter();
  const params = useParams();
  const propertyId = params.id as string;

  const [title, setTitle] = useState("");
  const [summary, setSummary] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [propertyName, setPropertyName] = useState("");
  const [visitDate, setVisitDate] = useState(() => toISODateLocal(new Date()));
  const [mediaFiles, setMediaFiles] = useState<MediaFile[]>([]);
  const [uploading, setUploading] = useState(false);

  // Agenda state
  const [agendaType, setAgendaType] = useState<"" | "acompanhamento" | "reuniao">("");
  const [meetingType, setMeetingType] = useState("");
  const [selectedItems, setSelectedItems] = useState<Record<string, boolean>>({});
  const [itemDescriptions, setItemDescriptions] = useState<Record<string, string>>({});
  const [itemDueDates, setItemDueDates] = useState<Record<string, string>>({});
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const [meetingActions, setMeetingActions] = useState<MeetingActionInput[]>([]);

  const searchParams = useSearchParams();
  const editActivityId = searchParams.get("activityId");
  const draftParam = searchParams.get("draft");
  const focusDemandId = searchParams.get("demand") || null;
  /** Aberto pelo board: relatório só leitura; demandas ainda podem ser concluídas/reagendadas. */
  const isViewOnly =
    !!editActivityId && searchParams.get("view") === "1";
  const [agendaItemIds, setAgendaItemIds] = useState<Record<string, string>>({});
  const [loadingEdit, setLoadingEdit] = useState(false);
  const [reportDemands, setReportDemands] = useState<ReportDemand[]>([]);
  const [assistantText, setAssistantText] = useState("");
  const [draftReady, setDraftReady] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const [showDraftChoiceModal, setShowDraftChoiceModal] = useState(false);
  const [propertyDrafts, setPropertyDrafts] = useState<DraftIndexEntry[]>([]);
  const [draftBanner, setDraftBanner] = useState<{
    updatedAt: number;
  } | null>(null);
  /** Impede autosave de reescrever o rascunho após Descartar (race do setTimeout). */
  const draftDiscardedRef = useRef(false);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);

  const isMeetingSelected = !!selectedItems[REUNIAO_CHECKLIST_KEY];
  const effectiveAgendaType: "acompanhamento" | "reuniao" = isMeetingSelected
    ? "reuniao"
    : "acompanhamento";
  const editLocksMeeting = !!editActivityId && agendaType === "reuniao";
  const editLocksChecklist = !!editActivityId && agendaType === "acompanhamento";

  const applyDraftToForm = (saved: StoredReportDraft) => {
    setTitle(saved.title);
    setSummary(saved.summary);
    setVisitDate(saved.visitDate || toISODateLocal(new Date()));
    setAgendaType(saved.agendaType || "");
    setMeetingType(saved.meetingType || "");
    const restoredItems = { ...(saved.selectedItems || {}) };
    if (saved.agendaType === "reuniao") {
      restoredItems[REUNIAO_CHECKLIST_KEY] = true;
    }
    setSelectedItems(restoredItems);
    setItemDescriptions(saved.itemDescriptions || {});
    setItemDueDates(saved.itemDueDates || {});
    setExpandedGroups(saved.expandedGroups || {});
    setMeetingActions(saved.meetingActions || []);
    setMediaFiles(
      (saved.mediaFiles || []).map((m) => ({
        ...m,
        preview: m.type === "image" ? m.url : undefined,
      }))
    );
    setAssistantText(saved.assistantText || "");
    setDraftBanner({ updatedAt: saved.updatedAt });
  };

  /**
   * Aplica o preenchimento sugerido pela IA ao formulário.
   * Só preenche os campos — nada é salvo até o usuário clicar em Salvar
   * (o usuário revisa tudo antes). Só existe em criação (a seção do
   * assistente não é renderizada em edição).
   */
  const handleAiApply = (draft: AiReportFillResult) => {
    if (draft.title) setTitle(draft.title);
    if (draft.summary) setSummary(draft.summary);
    if (draft.visitDate) setVisitDate(draft.visitDate);
    setAgendaType(draft.agendaType || "");
    if (draft.agendaType === "reuniao") {
      setMeetingType(draft.meetingType || "");
      setSelectedItems((prev) => ({
        ...prev,
        [REUNIAO_CHECKLIST_KEY]: true,
      }));
      setMeetingActions(
        draft.meetingActions.map((a) => ({
          category: a.category,
          description: a.description,
          dueDate: a.dueDate,
        }))
      );
    } else {
      setMeetingType("");
      setMeetingActions([]);
    }
    if (draft.agendaItems.length > 0) {
      const sel: Record<string, boolean> = {};
      const desc: Record<string, string> = {};
      const due: Record<string, string> = {};
      const groups: Record<string, boolean> = {};
      for (const item of draft.agendaItems) {
        const key = agendaItemKey(item.groupName, item.category);
        sel[key] = true;
        if (item.description) desc[key] = item.description;
        if (item.dueDate) due[key] = item.dueDate;
        groups[item.groupName] = true;
      }
      setSelectedItems((prev) => ({ ...prev, ...sel }));
      setItemDescriptions((prev) => ({ ...prev, ...desc }));
      setItemDueDates((prev) => ({ ...prev, ...due }));
      setExpandedGroups((prev) => ({ ...prev, ...groups }));
    }
  };

  const buildDraftPayload = (): Omit<
    ReportDraft,
    "version" | "updatedAt"
  > => ({
    title,
    summary,
    visitDate,
    agendaType: effectiveAgendaType,
    meetingType,
    selectedItems,
    itemDescriptions,
    itemDueDates,
    expandedGroups,
    meetingActions,
    mediaFiles: mediaFiles.map((m) => ({
      url: m.url,
      type: m.type,
      name: m.name,
    })),
    assistantText,
  });

  const resumeDraft = (draftId: string) => {
    const saved = loadDraftById(draftId);
    if (
      saved &&
      String(saved.propertyId) === String(propertyId) &&
      reportDraftHasContent(saved)
    ) {
      applyDraftToForm(saved);
      setCurrentDraftId(draftId);
    } else {
      setCurrentDraftId(createDraftId());
      setDraftBanner(null);
    }
    setShowDraftChoiceModal(false);
    setDraftReady(true);
  };

  const startNewDraft = () => {
    const empty = emptyReportDraft(toISODateLocal(new Date()));
    setTitle(empty.title);
    setSummary(empty.summary);
    setVisitDate(empty.visitDate);
    setAgendaType(empty.agendaType);
    setMeetingType(empty.meetingType);
    setSelectedItems(empty.selectedItems);
    setItemDescriptions(empty.itemDescriptions);
    setItemDueDates(empty.itemDueDates);
    setExpandedGroups(empty.expandedGroups);
    setMeetingActions(empty.meetingActions);
    setMediaFiles([]);
    setAssistantText("");
    setDraftBanner(null);
    setCurrentDraftId(createDraftId());
    setShowDraftChoiceModal(false);
    setDraftReady(true);
  };

  const handleSaveDraft = () => {
    if (!currentDraftId) return;
    const payload = buildDraftPayload();
    if (!reportDraftHasContent(payload)) return;
    saveDraftById(currentDraftId, propertyId, propertyName, payload);
    setDraftBanner({ updatedAt: Date.now() });
    router.push(`/empreendimentos/${propertyId}`);
  };

  const handleCancel = () => {
    // Sai sem modal. Rascunhos já salvos via "Salvar rascunho" permanecem.
    router.push(`/empreendimentos/${propertyId}`);
  };

  useEffect(() => {
    const session = getSessionUser();
    if (!session) {
      router.push("/login");
      return;
    }
    setSessionUser(session);

    apiFetch(`/api/properties/${propertyId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setPropertyName(data.name || "");
      })
      .catch(() => {});
  }, [propertyId, router]);

  // Restaura rascunho local (somente novo relatório)
  useEffect(() => {
    if (editActivityId) {
      setDraftReady(false);
      setDraftBanner(null);
      setCurrentDraftId(null);
      setShowDraftChoiceModal(false);
      return;
    }

    if (draftParam) {
      const saved = loadDraftById(draftParam);
      if (
        saved &&
        String(saved.propertyId) === String(propertyId) &&
        reportDraftHasContent(saved)
      ) {
        applyDraftToForm(saved);
        setCurrentDraftId(draftParam);
      } else {
        setCurrentDraftId(createDraftId());
        setDraftBanner(null);
      }
      setDraftReady(true);
      return;
    }

    const existing = listDraftsForProperty(propertyId);
    if (existing.length > 0) {
      setPropertyDrafts(existing);
      setShowDraftChoiceModal(true);
      setDraftReady(false);
      return;
    }

    setCurrentDraftId(createDraftId());
    setDraftReady(true);
  }, [propertyId, editActivityId, draftParam]);

  // Autosave do rascunho
  useEffect(() => {
    if (
      !draftReady ||
      editActivityId ||
      isViewOnly ||
      !currentDraftId ||
      draftDiscardedRef.current
    ) {
      return;
    }

    const payload = buildDraftPayload();

    const t = window.setTimeout(() => {
      if (draftDiscardedRef.current) return;
      saveDraftById(currentDraftId, propertyId, propertyName, payload);
    }, 450);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    draftReady,
    editActivityId,
    isViewOnly,
    currentDraftId,
    propertyId,
    propertyName,
    title,
    summary,
    visitDate,
    agendaType,
    meetingType,
    selectedItems,
    itemDescriptions,
    itemDueDates,
    expandedGroups,
    meetingActions,
    mediaFiles,
    assistantText,
  ]);

  const discardDraft = () => {
    // Bloqueia autosave pendente antes de limpar — evita “fantasma” no localStorage.
    draftDiscardedRef.current = true;
    setDraftReady(false);

    const idToClear = currentDraftId || draftParam;
    if (idToClear) clearDraftById(idToClear);

    router.push(`/empreendimentos/${propertyId}`);
  };

  useEffect(() => {
    if (!editActivityId) return;

    let cancelled = false;
    setLoadingEdit(true);
    setError("");

    void (async () => {
      try {
        const res = await apiFetch(`/api/activities/${editActivityId}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          if (!cancelled) {
            setError(
              (err as { error?: string }).error ||
                "Não foi possível carregar o relatório."
            );
            setLoadingEdit(false);
          }
          return;
        }
        const log = await res.json();
        if (cancelled) return;

        if (String(log.propertyId) !== String(propertyId)) {
          setError("Este relatório não pertence a este empreendimento.");
          setLoadingEdit(false);
          return;
        }

        setTitle(log.title || "");
        setSummary(log.summary || "");
        {
          const parsed = parseDateOnly(log.date);
          setVisitDate(parsed ? toISODateLocal(parsed) : toISODateLocal(new Date()));
        }

        const at =
          log.agendaType === "reuniao"
            ? "reuniao"
            : log.agendaType === "acompanhamento"
              ? "acompanhamento"
              : "";
        setAgendaType(at);
        setMeetingType(log.meetingType || "");

        setMediaFiles(
          (log.media || []).map((m: MediaFile) => ({
            url: m.url,
            type: m.type,
            name: m.name,
            preview: m.type === "image" ? m.url : undefined,
          }))
        );

        setReportDemands(
          (log.agendaItems || []).map(
            (it: ReportDemand) => ({
              id: it.id,
              groupName: it.groupName,
              category: it.category,
              description: it.description || "",
              dueDate: it.dueDate,
              completedAt: it.completedAt,
              completionNote: it.completionNote,
              completionMedia: it.completionMedia ?? null,
              completedBy: it.completedBy || null,
            })
          )
        );

        const nextExpanded: Record<string, boolean> = {};

        if (at === "acompanhamento" && log.agendaItems?.length) {
          const nextSelected: Record<string, boolean> = {};
          const nextDesc: Record<string, string> = {};
          const nextDue: Record<string, string> = {};
          const nextIds: Record<string, string> = {};

          for (const item of log.agendaItems) {
            if (item.groupName === "Reunião") continue;
            const key = `${item.groupName}::${item.category}`;
            nextSelected[key] = true;
            nextDesc[key] = item.description || "";
            if (item.dueDate) {
              const parsed = parseDateOnly(item.dueDate);
              if (parsed) nextDue[key] = toISODateLocal(parsed);
            }
            nextIds[key] = item.id;
            nextExpanded[item.groupName] = true;
          }
          setSelectedItems(nextSelected);
          setItemDescriptions(nextDesc);
          setItemDueDates(nextDue);
          setAgendaItemIds(nextIds);
          setExpandedGroups((prev) => ({ ...prev, ...nextExpanded }));
          setMeetingActions([]);
        } else if (at === "reuniao") {
          const nextSelected: Record<string, boolean> = {
            [REUNIAO_CHECKLIST_KEY]: true,
          };
          const nextDesc: Record<string, string> = {};
          const nextDue: Record<string, string> = {};
          const nextIds: Record<string, string> = {};
          const actions: MeetingActionInput[] = [];

          for (const item of log.agendaItems || []) {
            if (item.groupName === "Reunião") {
              actions.push({
                id: item.id,
                category: item.category || "",
                description: item.description || "",
                dueDate: (() => {
                  const parsed = parseDateOnly(item.dueDate);
                  return parsed ? toISODateLocal(parsed) : null;
                })(),
              });
              continue;
            }
            const key = `${item.groupName}::${item.category}`;
            nextSelected[key] = true;
            nextDesc[key] = item.description || "";
            if (item.dueDate) {
              const parsed = parseDateOnly(item.dueDate);
              if (parsed) nextDue[key] = toISODateLocal(parsed);
            }
            nextIds[key] = item.id;
            nextExpanded[item.groupName] = true;
          }

          setSelectedItems(nextSelected);
          setItemDescriptions(nextDesc);
          setItemDueDates(nextDue);
          setAgendaItemIds(nextIds);
          setExpandedGroups((prev) => ({ ...prev, Gestão: true, ...nextExpanded }));
          setMeetingActions(actions);
        } else {
          setSelectedItems({});
          setItemDescriptions({});
          setItemDueDates({});
          setAgendaItemIds({});
          setMeetingActions([]);
        }
      } catch {
        if (!cancelled) {
          setError("Não foi possível carregar o relatório.");
        }
      } finally {
        if (!cancelled) {
          setLoadingEdit(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [editActivityId, propertyId]);

  useEffect(() => {
    if (!editActivityId) setReportDemands([]);
  }, [editActivityId]);

  useEffect(() => {
    if (loadingEdit || !focusDemandId) return;
    const t = window.setTimeout(() => {
      document
        .getElementById(`demand-${focusDemandId}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 200);
    return () => window.clearTimeout(t);
  }, [loadingEdit, focusDemandId, reportDemands]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setUploading(true);
    setError("");

    try {
      const uploaded: MediaFile[] = [];
      for (let i = 0; i < files.length; i++) {
        const raw = files[i];
        // Fotos são comprimidas no browser (1600px, JPEG 0.72) antes do
        // upload — limite de ~4,5 MB de payload na Vercel (ver /api/upload).
        const file = raw.type.startsWith("image/")
          ? await compressImageFile(raw)
          : raw;
        const formData = new FormData();
        formData.append("file", file);
        formData.append("propertyId", propertyId);
        formData.append("kind", file.type.startsWith("video/") ? "video" : "photo");

        const res = await apiFetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(
            (data as { error?: string }).error || "Erro ao enviar arquivos."
          );
          return;
        }

        const data = await res.json();
        uploaded.push({
          url: data.url,
          type: data.type,
          name: data.name,
          preview: data.type === "image" ? data.url : undefined,
        });
      }
      setMediaFiles((prev) => [...prev, ...uploaded]);
    } catch {
      setError("Erro ao enviar arquivos.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeMedia = (index: number) => {
    setMediaFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const toggleItem = (groupName: string, category: string) => {
    const key = `${groupName}::${category}`;
    const isReuniao = isReuniaoCategory(groupName, category);

    if (isReuniao && editLocksChecklist) return;
    if (!isReuniao && editLocksMeeting) return;

    setSelectedItems((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
        if (isReuniao) {
          setMeetingType("");
          setMeetingActions([]);
        } else {
          setItemDescriptions((d) => {
            const nd = { ...d };
            delete nd[key];
            return nd;
          });
          setItemDueDates((dd) => {
            const ndd = { ...dd };
            delete ndd[key];
            return ndd;
          });
          setAgendaItemIds((ids) => {
            const nids = { ...ids };
            delete nids[key];
            return nids;
          });
        }
      } else {
        next[key] = true;
        if (isReuniao) {
          setExpandedGroups((g) => ({ ...g, Gestão: true }));
        }
      }
      return next;
    });
  };

  const setItemDueDate = (key: string, value: string | null) => {
    setItemDueDates((prev) => {
      const next = { ...prev };
      if (value === null || value === "") {
        delete next[key];
      } else {
        next[key] = value;
      }
      return next;
    });
  };

  const toggleGroup = (groupName: string) => {
    setExpandedGroups((prev) => ({ ...prev, [groupName]: !prev[groupName] }));
  };

  const buildAgendaItems = (): AgendaItemInput[] => {
    return Object.keys(selectedItems)
      .filter((key) => selectedItems[key] && key !== REUNIAO_CHECKLIST_KEY)
      .map((key) => {
        const [groupName, category] = key.split("::");
        return {
          id: agendaItemIds[key],
          groupName,
          category,
          description: itemDescriptions[key] || "",
          dueDate: itemDueDates[key] || null,
        };
      });
  };

  const addMeetingAction = () => {
    setMeetingActions((prev) => [
      ...prev,
      { category: "", description: "", dueDate: null },
    ]);
  };

  const updateMeetingAction = (
    index: number,
    patch: Partial<MeetingActionInput>
  ) => {
    setMeetingActions((prev) =>
      prev.map((a, i) => (i === index ? { ...a, ...patch } : a))
    );
  };

  const removeMeetingAction = (index: number) => {
    setMeetingActions((prev) => prev.filter((_, i) => i !== index));
  };

  const buildMeetingActions = (): AgendaItemInput[] => {
    return meetingActions
      .filter((a) => a.category.trim() || a.description.trim())
      .map((a) => ({
        id: a.id,
        groupName: "Reunião",
        category: a.category.trim() || "Ação",
        description: a.description.trim(),
        dueDate: a.dueDate,
      }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    if (!getSessionUser()) {
      setSubmitting(false);
      router.push("/login");
      return;
    }

    const checklistItems = buildAgendaItems();
    const meetingItems = isMeetingSelected ? buildMeetingActions() : [];
    const saveAgendaType = effectiveAgendaType;
    const agendaItems =
      saveAgendaType === "reuniao"
        ? [...meetingItems, ...checklistItems]
        : checklistItems;

    try {
      if (editActivityId) {
        const res = await apiFetch(`/api/activities/${editActivityId}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            summary,
            agendaType: saveAgendaType,
            meetingType:
              saveAgendaType === "reuniao" ? meetingType : "",
            agendaItems,
            mediaFiles,
            date: visitDate,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(
            (data as { error?: string }).error || "Erro ao atualizar relatório."
          );
          return;
        }
      } else {
        const res = await apiFetch("/api/activities", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            propertyId,
            title,
            summary,
            agendaType: saveAgendaType,
            meetingType:
              saveAgendaType === "reuniao" ? meetingType : "",
            agendaItems,
            mediaFiles,
            date: visitDate,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(
            (data as { error?: string }).error || "Erro ao salvar relatório."
          );
          return;
        }
        if (currentDraftId) clearDraftById(currentDraftId);
      }

      router.push(`/empreendimentos/${propertyId}`);
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  };

  const groupItemCount = (groupName: string) => {
    return Object.keys(selectedItems).filter((k) => k.startsWith(`${groupName}::`)).length;
  };

  /** Totais do cartão "Itens da visita" (texto de contagem do levantamento). */
  const totalAgendaItems = Object.values(AGENDA_GROUPS).reduce(
    (n, cats) => n + cats.length,
    0
  );
  const selectedAgendaCount = Object.keys(selectedItems).filter(
    (k) => selectedItems[k]
  ).length;

  /** Entregáveis = itens marcados no checklist (sem a chave de reunião). */
  const deliverables = Object.keys(selectedItems)
    .filter((key) => selectedItems[key] && key !== REUNIAO_CHECKLIST_KEY)
    .map((key) => {
      const [groupName, category] = key.split("::");
      return { key, groupName, category };
    });
  const deliverablesWithDue = deliverables.filter(
    (d) => !!itemDueDates[d.key]
  ).length;

  const totalDeadlines =
    Object.keys(itemDueDates).filter(
      (k) => selectedItems[k] && k !== REUNIAO_CHECKLIST_KEY
    ).length +
    (isMeetingSelected
      ? meetingActions.filter((a) => !!a.dueDate).length
      : 0);

  const isEdit = !!editActivityId;

  const handleFormSubmit = (e: React.FormEvent) => {
    if (isViewOnly) {
      e.preventDefault();
      return;
    }
    void handleSubmit(e);
  };

  const reportEffort = useMemo(() => {
    const checklist = buildAgendaItems().map((item) => ({
      groupName: item.groupName,
      category: item.category,
      description: item.description,
    }));
    const meetings = isMeetingSelected
      ? meetingActions
          .filter((a) => a.category.trim() || a.description.trim())
          .map((a) => ({
            groupName: "Reunião",
            category: a.category,
            description: a.description,
          }))
      : [];
    return computeEffort({
      agendaType: effectiveAgendaType,
      agendaItems: [...meetings, ...checklist],
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    effectiveAgendaType,
    isMeetingSelected,
    selectedItems,
    itemDescriptions,
    itemDueDates,
    meetingActions,
    agendaItemIds,
  ]);

  const visitPrintItems = useMemo(() => {
    const checklist = Object.keys(selectedItems)
      .filter((key) => selectedItems[key] && key !== REUNIAO_CHECKLIST_KEY)
      .map((key) => {
        const [, category] = key.split("::");
        return {
          category: category || key,
          description: itemDescriptions[key] || "",
          dueDate: itemDueDates[key] || null,
        };
      });
    const meetings = isMeetingSelected
      ? meetingActions
          .filter((a) => a.category.trim() || a.description.trim())
          .map((a) => ({
            category: a.category || "Encaminhamento",
            description: a.description || "",
            dueDate: a.dueDate,
          }))
      : [];
    return [...meetings, ...checklist];
  }, [
    selectedItems,
    itemDescriptions,
    itemDueDates,
    isMeetingSelected,
    meetingActions,
  ]);

  const visitPhotoFiles = useMemo(
    () => mediaFiles.filter((m) => m.type === "image"),
    [mediaFiles]
  );

  const agendaTypeLabel =
    effectiveAgendaType === "reuniao"
      ? meetingType
        ? `Reunião · ${displayMeetingType(meetingType)}`
        : "Reunião"
      : "Acompanhamento";

  const visitDateLabel = formatDateBR(visitDate) || visitDate;

  const buildVisitEmail = useCallback(
    () =>
      buildVisitReportEmail({
        propertyName: propertyName || "Empreendimento",
        visitDateLabel,
        agendaTypeLabel,
        title: title.trim() || undefined,
        summary,
        itemCount: visitPrintItems.length,
        photoCount: visitPhotoFiles.length,
        senderName: sessionUser?.name || "",
        highlightItems: visitPrintItems.map((i) => ({
          category: i.category,
          description: i.description,
        })),
      }),
    [
      propertyName,
      visitDateLabel,
      agendaTypeLabel,
      title,
      summary,
      visitPrintItems,
      visitPhotoFiles.length,
      sessionUser?.name,
    ]
  );

  const buildVisitSnapshot = useCallback(() => {
    return {
      version: 1 as const,
      type: "visit" as const,
      createdAt: new Date().toISOString(),
      property: {
        id: propertyId,
        name: propertyName || "Empreendimento",
      },
      periodLabel: visitDateLabel,
      reportTitle: "Relatório de acompanhamento",
      exporter: exporterFromSession(sessionUser),
      payload: {
        activityId: editActivityId ? editActivityId : undefined,
        visitDate,
        visitDateLabel,
        agendaType: effectiveAgendaType,
        agendaTypeLabel,
        meetingType: meetingType || undefined,
        title: title.trim() || undefined,
        summary,
        items: visitPrintItems.map((i) => ({
          category: i.category,
          description: i.description,
          dueDate: i.dueDate,
        })),
        photos: visitPhotoFiles.map((f) => ({
          url: f.url,
          name: f.name || "",
        })),
      },
    };
  }, [
    propertyId,
    propertyName,
    visitDateLabel,
    sessionUser,
    editActivityId,
    visitDate,
    effectiveAgendaType,
    agendaTypeLabel,
    meetingType,
    title,
    summary,
    visitPrintItems,
    visitPhotoFiles,
  ]);

  const visitShareContext = useMemo<ReportShareContext>(
    () => ({
      reportType: "visit",
      filters: {
        activityId: editActivityId ? editActivityId : undefined,
      },
      buildSnapshot: buildVisitSnapshot,
    }),
    [editActivityId, buildVisitSnapshot]
  );

  /** Relatório já persistido (não rascunho). */
  const canExportVisit = isEdit && !loadingEdit;

  return (
    <div className="min-h-screen bg-bg">
      <div className="no-print">
        <Navbar />
      </div>

      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8 print-sheet">
        {/* Breadcrumb + export (somente relatório salvo) */}
        <div className="no-print mb-6 flex items-center justify-between gap-3 flex-wrap">
          <nav className="flex items-center gap-2 text-sm text-gray-500">
            <Link
              href="/dashboard"
              className="hover:text-brand-600 transition-colors"
            >
              Dashboard
            </Link>
            <span>/</span>
            <Link
              href={`/empreendimentos/${propertyId}`}
              className="hover:text-brand-600 transition-colors"
            >
              {propertyName || "Empreendimento"}
            </Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">
              {isViewOnly
                ? "Ver relatório"
                : isEdit
                  ? "Relatório"
                  : "Novo relatório de visita"}
            </span>
          </nav>
          {canExportVisit && (
            <div
              className="flex items-center gap-2 flex-wrap"
              role="group"
              aria-label="Enviar relatório"
            >
              <Button
                type="button"
                variant="ghost"
                size="md"
                onClick={() => setEmailOpen(true)}
                iconLeft={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                }
              >
                Preparar e-mail
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                onClick={() =>
                  printAsBrandPdf({
                    propertyName: propertyName || "Empreendimento",
                    reportType: BRAND_REPORT_TYPES.VISIT,
                  })
                }
                iconLeft={
                  <svg
                    className="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                    aria-hidden
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                  </svg>
                }
              >
                Salvar PDF
              </Button>
            </div>
          )}
        </div>

        {/* PDF / impressão — resumo + fotos */}
        {canExportVisit && (
          <div className="print-only">
            <header className="mb-6 break-inside-avoid">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.2em] text-brand-700 font-bold mb-1">
                    {agendaTypeLabel} · {visitDateLabel}
                  </p>
                  <h1 className="text-2xl font-bold text-navy tracking-tight">
                    {propertyName || "Empreendimento"}
                  </h1>
                  {title.trim() && (
                    <p className="text-sm text-text-soft mt-1">{title.trim()}</p>
                  )}
                </div>
                <BrandMark />
              </div>
            </header>

            <section className="mb-6 break-inside-avoid">
              <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-2">
                Resumo do que foi feito
              </h2>
              <p className="text-sm text-text whitespace-pre-wrap leading-relaxed">
                {summary.trim() || "—"}
              </p>
            </section>

            {visitPrintItems.length > 0 && (
              <section className="mb-6">
                <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-3">
                  Itens e comentários
                </h2>
                <ul className="space-y-3">
                  {visitPrintItems.map((item, idx) => (
                    <li
                      key={`${item.category}-${idx}`}
                      className="break-inside-avoid border-b border-bg-soft pb-3"
                    >
                      <p className="text-sm font-semibold text-navy">
                        {item.category}
                        {item.dueDate && (
                          <span className="ml-2 text-xs font-medium text-text-soft">
                            · prazo {formatDateBR(item.dueDate)}
                          </span>
                        )}
                      </p>
                      {item.description.trim() && (
                        <p className="text-sm text-text mt-1 whitespace-pre-wrap">
                          {item.description.trim()}
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {visitPhotoFiles.length > 0 && (
              <section className="mb-6">
                <h2 className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600 mb-3">
                  Evidências fotográficas ({visitPhotoFiles.length})
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  {visitPhotoFiles.map((file, index) => (
                    <figure
                      key={`${file.url}-${index}`}
                      className="break-inside-avoid rounded-xl overflow-hidden border border-bg-soft"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={file.url}
                        alt={file.name || `Foto ${index + 1}`}
                        className="w-full max-h-64 object-contain bg-bg-soft"
                      />
                      {file.name && (
                        <figcaption className="text-[10px] text-text-soft px-2 py-1 truncate">
                          {file.name}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}

            <ReportSignature
              user={sessionUser}
              reportTitle="Relatório de acompanhamento"
              reportSubtitle={`${propertyName || "Empreendimento"} · ${visitDateLabel}`}
              variant="print"
            />
          </div>
        )}

        <div className="no-print bg-white rounded-2xl border border-gray-100 shadow-sm p-6 md:p-8 relative">
          {editActivityId && loadingEdit && (
            <div className="absolute inset-0 z-10 bg-white/85 flex items-center justify-center rounded-2xl">
              <p className="text-sm font-medium text-gray-600">Carregando relatório…</p>
            </div>
          )}
          <h1 className="text-2xl font-bold text-gray-900 mb-1">
            {isViewOnly
              ? "Relatório"
              : isEdit
                ? "Relatório"
                : "Novo relatório de visita"}
          </h1>
          <p className="text-gray-500 text-sm mb-8">
            {isViewOnly
              ? "Somente leitura. Conclua ou reagende demandas abaixo — o conteúdo do relatório não é editável por aqui."
              : isEdit
                ? "Edite o registro, acompanhe o esforço e conclua demandas com justificativa."
                : "Registre as informações da visita realizada no empreendimento."}
          </p>

          {!editActivityId && draftBanner && (
            <div className="mb-6 px-4 py-3 bg-brand-50 border border-brand-200 rounded-xl text-sm text-brand-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <p>
                <span className="font-semibold">Rascunho recuperado</span>
                {draftBanner.updatedAt
                  ? ` · salvo em ${formatDraftSavedAt(draftBanner.updatedAt)}`
                  : ""}
                . Continuamos de onde você parou neste relatório.
              </p>
              <button
                type="button"
                onClick={discardDraft}
                className="shrink-0 text-xs font-semibold text-text-soft hover:text-critical underline-offset-2 hover:underline"
              >
                Descartar rascunho
              </button>
            </div>
          )}

          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          {!editActivityId && (
            <AiReportAssistant
              propertyName={propertyName}
              onApply={handleAiApply}
              draftText={assistantText}
              onDraftTextChange={setAssistantText}
            />
          )}

          {totalDeadlines > 0 && (
            <div className="mb-6 px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center gap-2">
              <svg
                className="w-4 h-4 shrink-0"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>
                {totalDeadlines}{" "}
                {totalDeadlines === 1 ? "demanda com prazo" : "demandas com prazo"}{" "}
                — após salvar, aparece no board de demandas do empreendimento.
              </span>
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-8">
            {isEdit && reportEffort.total > 0 && (
              <div className="rounded-2xl border border-bg-soft bg-bg-soft/40 p-5">
                <h2 className="text-xs font-semibold tracking-[0.14em] uppercase text-brand-600">
                  Esforço deste relatório
                </h2>
                <p className="text-xs text-text-soft mt-1 mb-4">
                  Distribuído pelos tópicos marcados nos itens de agenda.
                </p>
                <EffortChart breakdown={reportEffort} variant="full" showHeader={false} />
              </div>
            )}

            {isEdit && reportDemands.some((d) => d.dueDate || d.completedAt) && (
              <div>
                <div className="mb-3">
                  <h2 className="text-sm font-semibold text-gray-700">
                    Demandas deste relatório
                  </h2>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {isViewOnly
                      ? "Conclua com justificativa ou defina um novo prazo. O restante do relatório é só leitura."
                      : "Conclua aqui com justificativa completa e evidências (fotos/vídeos). O board do empreendimento só aponta para este relatório."}
                  </p>
                </div>
                <ReportDemandPanel
                  items={reportDemands}
                  focusId={focusDemandId}
                  onChanged={(updated) => {
                    setReportDemands((prev) =>
                      prev.map((d) =>
                        d.id === updated.id ? { ...d, ...updated } : d
                      )
                    );
                  }}
                />
              </div>
            )}

            <fieldset
              disabled={isViewOnly || (!editActivityId && !draftReady)}
              className={`space-y-8 min-w-0 ${
                isViewOnly || (!editActivityId && !draftReady)
                  ? "opacity-60"
                  : ""
              }`}
            >
            {/* ───── Cartão: Informações da visita ───── */}
            <div className="rounded-2xl border border-gray-200 p-5 space-y-5">
              <h2 className="text-sm font-semibold text-gray-700">
                Informações da visita
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-2">
                    Data da Vistoria
                  </label>
                  <BrDateInput
                    value={visitDate}
                    onChange={setVisitDate}
                    required
                    className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Título{" "}
                  <span className="text-xs font-normal text-gray-400">
                    (usado no filtro de relatórios)
                  </span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={120}
                  placeholder='Ex.: "Vistoria mensal — Outubro" ou "Assembleia ordinária"'
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 transition-all placeholder:text-gray-400"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Observações gerais
                </label>
                <textarea
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  rows={4}
                  required
                  placeholder="Descreva a situação geral do empreendimento..."
                  className="w-full px-4 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 transition-all placeholder:text-gray-400 resize-none"
                />
              </div>
            </div>

            {/* ───── Cartão: Itens da visita ───── */}
            <div className="rounded-2xl border border-gray-200 p-5 space-y-4">
              <div className="flex items-baseline justify-between gap-3 flex-wrap">
                <h2 className="text-sm font-semibold text-gray-700">
                  Itens da visita
                </h2>
                <p className="text-xs text-gray-400">
                  {selectedAgendaCount}/{totalAgendaItems} itens selecionados
                </p>
              </div>
              <p className="text-xs text-gray-400">
                Marque o que foi vistoriado ou registrado. Em{" "}
                <strong>Gestão → Reunião</strong>, escolha o subtipo e as ações.
                Defina prazo se ficar pendente — inclusive datas passadas (vencidas).
              </p>

              {/* Abas em pílulas por categoria (ativa destacada) */}
              <div className="flex flex-wrap gap-2">
                {Object.entries(AGENDA_GROUPS).map(([groupName, categories]) => {
                  const isOpen = expandedGroups[groupName] ?? false;
                  return (
                    <button
                      key={groupName}
                      type="button"
                      onClick={() => toggleGroup(groupName)}
                      aria-pressed={isOpen}
                      className={`px-3 py-1.5 rounded-full border text-xs font-semibold transition-colors ${
                        isOpen
                          ? "bg-brand-600 border-brand-600 text-white"
                          : "bg-white border-gray-200 text-gray-600 hover:border-brand-300 hover:text-brand-700"
                      }`}
                    >
                      {groupName} ({categories.length})
                    </button>
                  );
                })}
              </div>

              {Object.entries(AGENDA_GROUPS).map(([groupName, categories]) => {
                const count = groupItemCount(groupName);
                const isOpen = expandedGroups[groupName] ?? false;

                return (
                  <div
                    key={groupName}
                    className="border border-gray-200 rounded-xl overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleGroup(groupName)}
                      className="w-full flex items-center justify-between px-4 py-3 bg-gray-50 hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-semibold text-gray-700">
                          {groupName}
                        </span>
                        {count > 0 && (
                          <span className="text-xs bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full font-medium">
                            {count} selecionado{count > 1 ? "s" : ""}
                          </span>
                        )}
                      </div>
                      <svg
                        className={`w-4 h-4 shrink-0 text-gray-400 transition-transform ${isOpen ? "rotate-90" : ""}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 5l7 7-7 7"
                        />
                      </svg>
                    </button>

                    {isOpen && (
                      <div className="px-4 py-3 space-y-2 border-t border-gray-100">
                        {categories.map((cat) => {
                          const key = `${groupName}::${cat}`;
                          const isChecked = !!selectedItems[key];
                          const isReuniao = isReuniaoCategory(groupName, cat);
                          const dueDate = itemDueDates[key];
                          const hasDeadline = !!dueDate;
                          const checkboxDisabled =
                            (isReuniao && editLocksChecklist) ||
                            (!isReuniao && editLocksMeeting);

                          return (
                            <div key={cat}>
                              <label className="flex items-center gap-3 py-1.5 cursor-pointer group">
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  disabled={checkboxDisabled}
                                  onChange={() => toggleItem(groupName, cat)}
                                  className="w-4 h-4 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20 disabled:opacity-50"
                                />
                                <span className="text-sm text-gray-700 group-hover:text-gray-900">
                                  {cat}
                                  {isReuniao && (
                                    <span className="ml-1.5 text-xs text-text-soft font-normal">
                                      (subtipo + encaminhamentos)
                                    </span>
                                  )}
                                </span>
                              </label>

                              {isChecked && !isReuniao && (
                                <div className="ml-7 mt-1 mb-3 space-y-2">
                                  <textarea
                                    value={itemDescriptions[key] || ""}
                                    onChange={(e) =>
                                      setItemDescriptions((prev) => ({
                                        ...prev,
                                        [key]: e.target.value,
                                      }))
                                    }
                                    rows={2}
                                    placeholder={`Observações sobre ${cat}...`}
                                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 resize-none placeholder:text-gray-400"
                                  />
                                  <DeadlineToggle
                                    hasDeadline={hasDeadline}
                                    dueDate={dueDate}
                                    onToggle={() =>
                                      setItemDueDate(
                                        key,
                                        hasDeadline
                                          ? null
                                          : toISODateLocal(
                                              new Date(
                                                Date.now() +
                                                  7 * 24 * 60 * 60 * 1000
                                              )
                                            )
                                      )
                                    }
                                    onChangeDate={(value) =>
                                      setItemDueDate(key, value)
                                    }
                                  />
                                </div>
                              )}

                              {isChecked && isReuniao && (
                                <div className="ml-7 mt-2 mb-4 space-y-4">
                                  <div>
                                    <p className="text-xs font-semibold text-text-soft mb-2">
                                      Subtipo da reunião
                                    </p>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                      {MEETING_SUBTYPES.map((mt) => (
                                        <button
                                          key={mt}
                                          type="button"
                                          onClick={() => setMeetingType(mt)}
                                          className={`px-3 py-2 rounded-xl border-2 text-xs font-medium transition-all duration-300 ease-brand ${
                                            meetingType === mt
                                              ? "border-brand-500 bg-brand-50 text-brand-700"
                                              : "border-gray-200 text-gray-500 hover:border-gray-300"
                                          }`}
                                        >
                                          {mt}
                                        </button>
                                      ))}
                                    </div>
                                    {meetingType &&
                                      !MEETING_SUBTYPES.includes(
                                        meetingType as (typeof MEETING_SUBTYPES)[number]
                                      ) && (
                                        <p className="text-xs text-text-soft mt-2">
                                          Legado:{" "}
                                          {displayMeetingType(meetingType)}
                                        </p>
                                      )}
                                  </div>

                                  <div>
                                    <div className="flex items-center justify-between mb-2">
                                      <p className="text-xs font-semibold text-text-soft">
                                        Ações / encaminhamentos
                                      </p>
                                      <button
                                        type="button"
                                        onClick={addMeetingAction}
                                        className="inline-flex items-center gap-1 text-xs font-semibold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-100 px-2.5 py-1 rounded-lg transition-colors duration-300 ease-brand"
                                      >
                                        + Ação
                                      </button>
                                    </div>
                                    {meetingActions.length === 0 ? (
                                      <div className="border-2 border-dashed border-gray-200 rounded-xl p-4 text-center">
                                        <p className="text-xs text-gray-400">
                                          Nenhuma ação registrada.
                                        </p>
                                        <button
                                          type="button"
                                          onClick={addMeetingAction}
                                          className="mt-2 text-xs text-brand-600 font-medium hover:underline"
                                        >
                                          Adicionar primeira ação
                                        </button>
                                      </div>
                                    ) : (
                                      <div className="space-y-3">
                                        {meetingActions.map((action, index) => (
                                          <MeetingActionRow
                                            key={index}
                                            action={action}
                                            onChange={(patch) =>
                                              updateMeetingAction(index, patch)
                                            }
                                            onRemove={() =>
                                              removeMeetingAction(index)
                                            }
                                          />
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* ───── Cartão: Entregáveis e próximos passos ───── */}
            <div className="rounded-2xl border border-gray-200 p-5 space-y-3">
              <div className="flex items-center justify-between gap-3 flex-wrap">
                <h2 className="text-sm font-semibold text-gray-700">
                  Entregáveis e próximos passos
                </h2>
                <span className="text-xs bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full font-medium">
                  {deliverablesWithDue} de {deliverables.length}
                </span>
              </div>
              {deliverables.length === 0 ? (
                <p className="text-xs text-gray-400">
                  Nenhum entregável ainda — marque itens da visita acima e
                  defina um prazo para cada pendência.
                </p>
              ) : (
                <ul className="space-y-1">
                  {deliverables.map(({ key, groupName, category }) => (
                    <li
                      key={key}
                      className="flex items-center gap-3 py-1.5"
                    >
                      <input
                        type="checkbox"
                        checked
                        onChange={() => toggleItem(groupName, category)}
                        aria-label={category}
                        className="w-4 h-4 shrink-0 rounded border-gray-300 text-brand-500 focus:ring-brand-500/20"
                      />
                      <span className="flex-1 min-w-0 text-sm text-gray-700 truncate">
                        {category}
                        <span className="ml-1.5 text-xs text-gray-400">
                          · {groupName}
                        </span>
                      </span>
                      <BrDateInput
                        value={itemDueDates[key] || ""}
                        onChange={(value) => setItemDueDate(key, value)}
                        aria-label={`Prazo de ${category}`}
                        className="px-3 py-1.5 border border-gray-200 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 w-[9.5rem] shrink-0"
                      />
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Anexos (Imagens e Vídeos) */}
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-3">
                Anexos{" "}
                <span className="font-normal text-gray-400">(fotos e vídeos)</span>
              </label>

              <label className="flex flex-col items-center justify-center gap-3 p-6 border-2 border-dashed border-gray-300 rounded-xl cursor-pointer hover:border-brand-400 hover:bg-brand-50/30 transition-all">
                <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
                  <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                </div>
                <div className="text-center">
                  <span className="text-sm font-medium text-brand-600">
                    {uploading ? "Enviando..." : "Clique para adicionar arquivos"}
                  </span>
                  <p className="text-xs text-gray-400 mt-1">
                    JPG, PNG, WebP, MP4, WebM — até 10 MB por arquivo; fotos
                    são comprimidas automaticamente
                  </p>
                </div>
                <input
                  type="file"
                  multiple
                  accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                  onChange={handleFileUpload}
                  disabled={uploading}
                  className="hidden"
                />
              </label>

              {mediaFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4">
                  {mediaFiles.map((file, index) => (
                    <div
                      key={index}
                      className="relative group rounded-xl overflow-hidden border border-gray-200 bg-gray-50"
                    >
                      {file.type === "image" ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={file.url}
                          alt={file.name}
                          className="w-full h-32 object-cover"
                        />
                      ) : (
                        <div className="w-full h-32 flex flex-col items-center justify-center gap-2 bg-gray-100">
                          <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="text-xs text-gray-500 px-2 truncate max-w-full">
                            {file.name}
                          </span>
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => removeMedia(index)}
                        className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                      </button>
                      <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/50 to-transparent px-2 py-1.5">
                        <p className="text-xs text-white truncate">{file.name}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            </fieldset>

            {/* Submit / voltar — fora do fieldset para não travar o link em view */}
            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3 pt-4 border-t border-bg-soft">
              {!isViewOnly && (
                <>
                  {!isEdit ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="md"
                      onClick={handleCancel}
                      disabled={!draftReady && !showDraftChoiceModal}
                    >
                      Cancelar
                    </Button>
                  ) : (
                    <Link
                      href={`/empreendimentos/${propertyId}`}
                      className="inline-flex items-center justify-center text-[15px] font-medium px-6 py-3 rounded-xl gap-2 bg-transparent text-graphite border border-bg-soft hover:border-brand-300 hover:text-brand-700 hover:bg-brand-50/40 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                    >
                      Cancelar
                    </Link>
                  )}
                  <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                    {!isEdit && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        onClick={handleSaveDraft}
                        disabled={!draftReady || loadingEdit}
                      >
                        Salvar rascunho
                      </Button>
                    )}
                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      disabled={
                        submitting ||
                        !summary.trim() ||
                        loadingEdit ||
                        (!isEdit && !draftReady)
                      }
                    >
                      {submitting
                        ? "Salvando..."
                        : isEdit
                          ? "Salvar alterações"
                          : "Salvar"}
                    </Button>
                  </div>
                </>
              )}
              {isViewOnly && (
                <Link
                  href={`/empreendimentos/${propertyId}`}
                  className="w-full sm:w-auto inline-flex items-center justify-center text-[15px] font-medium px-6 py-3 rounded-xl gap-2 bg-transparent text-graphite border border-bg-soft hover:border-brand-300 hover:text-brand-700 hover:bg-brand-50/40 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-300 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                >
                  Voltar ao empreendimento
                </Link>
              )}
            </div>
          </form>
        </div>

        {showDraftChoiceModal && propertyDrafts.length > 0 && (
          <ExistingDraftsModal
            drafts={propertyDrafts}
            propertyName={propertyName}
            onResume={resumeDraft}
            onStartNew={startNewDraft}
            onDismiss={() => router.push(`/empreendimentos/${propertyId}`)}
          />
        )}
      </main>

      {canExportVisit && (
        <PrepareReportEmailModal
          open={emailOpen}
          onClose={() => setEmailOpen(false)}
          propertyId={propertyId}
          eyebrow="Acompanhamento"
          buildEmail={buildVisitEmail}
          pdfHint="Anexe o PDF do relatório ou fotos avulsas se precisar."
          shareContext={visitShareContext}
        />
      )}
    </div>
  );
}

function ExistingDraftsModal({
  drafts,
  propertyName,
  onResume,
  onStartNew,
  onDismiss,
}: {
  drafts: DraftIndexEntry[];
  propertyName: string;
  onResume: (draftId: string) => void;
  onStartNew: () => void;
  onDismiss: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="existing-drafts-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-navy/40 backdrop-blur-[2px]"
        aria-label="Fechar"
        onClick={onDismiss}
      />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-card border border-bg-soft max-h-[90vh] overflow-y-auto">
        <div className="p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
              Rascunhos
            </p>
            <h2
              id="existing-drafts-title"
              className="text-xl font-bold text-navy tracking-tight mt-1"
            >
              Retomar ou começar novo?
            </h2>
            <p className="text-sm text-text-soft mt-1">
              {drafts.length === 1
                ? `Há um rascunho aberto para ${propertyName || "este empreendimento"}.`
                : `Há ${drafts.length} rascunhos abertos para ${propertyName || "este empreendimento"}.`}
            </p>
          </div>

          <ul className="space-y-2">
            {drafts.map((draft) => (
              <li key={draft.draftId}>
                <button
                  type="button"
                  onClick={() => onResume(draft.draftId)}
                  className="w-full text-left rounded-xl border border-bg-soft px-4 py-3 hover:border-brand-200/60 hover:bg-brand-50/40 transition-all duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                  <p className="text-sm font-bold text-navy tracking-tight truncate">
                    {draft.title?.trim() || "Rascunho sem título"}
                  </p>
                  <p className="text-xs text-text-soft mt-0.5">
                    {[draft.agendaHint, formatDraftSavedAt(draft.updatedAt)]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                  <span className="mt-2 inline-flex text-xs font-medium text-brand-700">
                    Retomar →
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onDismiss}
              className="inline-flex items-center justify-center border border-bg-soft text-graphite hover:border-brand-300 hover:text-brand-700 text-sm font-medium px-5 py-2.5 rounded-xl transition-all duration-300 ease-brand"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={onStartNew}
              className="inline-flex items-center justify-center bg-brand-500 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand hover:bg-brand-600 hover:-translate-y-0.5 transition-all duration-300 ease-brand"
            >
              Começar novo relatório
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function DeadlineToggle({
  hasDeadline,
  dueDate,
  onToggle,
  onChangeDate,
}: {
  hasDeadline: boolean;
  dueDate: string | undefined;
  onToggle: () => void;
  onChangeDate: (value: string) => void;
}) {
  return (
    <div className="flex items-center gap-2 flex-wrap">
      <button
        type="button"
        onClick={onToggle}
        className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 rounded-lg border transition-all ${
          hasDeadline
            ? "bg-amber-50 border-amber-300 text-amber-700"
            : "bg-white border-gray-200 text-gray-500 hover:border-gray-300"
        }`}
      >
        <span className="text-sm leading-none">{hasDeadline ? "🕒" : "✓"}</span>
        {hasDeadline ? "Tem prazo" : "Sem prazo (concluído hoje)"}
      </button>
      {hasDeadline && (
        <BrDateInput
          value={dueDate || ""}
          onChange={onChangeDate}
          className="px-3 py-1.5 border border-amber-300 bg-amber-50/50 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-amber-400/30 focus:border-amber-500 w-[9.5rem]"
        />
      )}
    </div>
  );
}

function MeetingActionRow({
  action,
  onChange,
  onRemove,
}: {
  action: MeetingActionInput;
  onChange: (patch: Partial<MeetingActionInput>) => void;
  onRemove: () => void;
}) {
  const hasDeadline = !!action.dueDate;
  return (
    <div className="flex gap-3 p-4 bg-gray-50 rounded-xl">
      <div className="flex-1 space-y-2">
        <input
          type="text"
          value={action.category}
          onChange={(e) => onChange({ category: e.target.value })}
          placeholder="Título da ação (ex: Cobrar fornecedor X)"
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 bg-white"
        />
        <textarea
          value={action.description}
          onChange={(e) => onChange({ description: e.target.value })}
          rows={2}
          placeholder="Detalhes / responsável / contexto"
          className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-400/20 focus:border-brand-500 bg-white resize-none placeholder:text-gray-400"
        />
        <DeadlineToggle
          hasDeadline={hasDeadline}
          dueDate={action.dueDate ?? undefined}
          onToggle={() =>
            onChange({
              dueDate: hasDeadline
                ? null
                : toISODateLocal(
                    new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                  ),
            })
          }
          onChangeDate={(value) =>
            onChange({ dueDate: value ? value : null })
          }
        />
      </div>
      <button
        type="button"
        onClick={onRemove}
        className="self-start p-2 text-gray-400 hover:text-red-500 transition-colors"
      >
        <svg
          className="w-4 h-4"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M6 18L18 6M6 6l12 12"
          />
        </svg>
      </button>
    </div>
  );
}
