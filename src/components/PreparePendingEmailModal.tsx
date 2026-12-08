"use client";

import { useCallback } from "react";
import PrepareReportEmailModal, {
  type ReportShareContext,
} from "@/components/PrepareReportEmailModal";
import type { BoardSummary } from "@/lib/demand";
import {
  buildPendingReportEmail,
  type PendingEmailDemand,
} from "@/lib/reportEmail";

interface Props {
  open: boolean;
  onClose: () => void;
  propertyId: string;
  propertyName: string;
  periodLabel: string;
  summary: BoardSummary;
  demands: PendingEmailDemand[];
  senderName: string;
  /** Contexto para criar link hospedado (snapshot + filtros da tela). */
  shareContext?: ReportShareContext;
}

/** Compat: pendências usam o modal genérico com template de pendências. */
export default function PreparePendingEmailModal({
  open,
  onClose,
  propertyId,
  propertyName,
  periodLabel,
  summary,
  demands,
  senderName,
  shareContext,
}: Props) {
  const buildEmail = useCallback(
    () =>
      buildPendingReportEmail({
        propertyName,
        periodLabel,
        summary,
        demands,
        senderName,
      }),
    [propertyName, periodLabel, summary, demands, senderName]
  );

  return (
    <PrepareReportEmailModal
      open={open}
      onClose={onClose}
      propertyId={propertyId}
      eyebrow="Pendências"
      buildEmail={buildEmail}
      pdfHint="Anexe o PDF do relatório ou outros arquivos se precisar."
      shareContext={shareContext}
    />
  );
}
