"use client";

import { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import BrandMark from "@/components/BrandMark";
import Button from "@/components/ui/Button";
import SupervisionForm from "@/components/supervision/SupervisionForm";
import SupervisionReportView from "@/components/supervision/SupervisionReportView";
import { BRAND_REPORT_TYPES, printAsBrandPdf } from "@/lib/exportFileName";
import { formatDateBR } from "@/lib/formatDate";
import type {
  CarriedIssue,
  DraftHeader,
  PreviousMeter,
  PublicLinkStatus,
  SupervisionPayloadV2,
} from "@/lib/supervision";
import type { SupervisionTemplate } from "@/lib/supervisionTemplate";
import { defaultSupervisionTemplate } from "@/lib/supervisionTemplate";

type PublicState = {
  status: PublicLinkStatus;
  expiresAt: string;
  reportDate: string;
  property: { id: string; name: string };
  recipientName?: string;
  template: SupervisionTemplate;
  previousMeters: PreviousMeter[];
  carriedIssues: CarriedIssue[];
  draft: { payload: SupervisionPayloadV2; header: DraftHeader } | null;
  report: {
    id: string;
    shift: string;
    responsibleName: string;
    responsibleRole: string;
    responsibleTime: string;
    payload: SupervisionPayloadV2;
    template: SupervisionTemplate;
    createdAt: string;
  } | null;
};

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <header className="no-print border-b border-bg-soft bg-white">
        <div className="max-w-xl mx-auto px-4 py-3 flex items-center gap-2">
          <BrandMark size="sm" />
          <span className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
            Supervisão
          </span>
        </div>
      </header>
      <main className="max-w-xl mx-auto px-4 py-5">{children}</main>
    </div>
  );
}

const emptyState = (): PublicState => ({
  status: "not_found",
  expiresAt: "",
  reportDate: "",
  property: { id: "", name: "" },
  template: defaultSupervisionTemplate(),
  previousMeters: [],
  carriedIssues: [],
  draft: null,
  report: null,
});

export default function SupervisionPublicPage() {
  const params = useParams();
  const token = decodeURIComponent(String(params.token || ""));
  const [data, setData] = useState<PublicState | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    const res = await fetch(`/api/s/${encodeURIComponent(token)}`);
    if (res.status === 404) {
      setData(emptyState());
      setLoading(false);
      return;
    }
    const json = (await res.json()) as PublicState;
    setData(json);
    setLoading(false);
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <Frame>
        <p className="text-sm text-text-soft">Carregando formulário…</p>
      </Frame>
    );
  }

  if (!data || data.status === "not_found") {
    return (
      <Frame>
        <h1 className="text-2xl font-bold text-navy tracking-tight">
          Link não encontrado
        </h1>
        <p className="text-sm text-text-soft mt-2">
          Peça um novo link ao responsável pelo empreendimento. Cada relatório
          usa um link do dia.
        </p>
      </Frame>
    );
  }

  if (data.status === "expired") {
    return (
      <Frame>
        <h1 className="text-2xl font-bold text-navy tracking-tight">
          Link expirado
        </h1>
        <p className="text-sm text-text-soft mt-2">
          Este formulário valia por 24 horas. Solicite um novo link ao
          responsável pelo empreendimento.
        </p>
      </Frame>
    );
  }

  if (data.status === "readonly" && data.report) {
    return (
      <Frame>
        <div className="no-print mb-4 space-y-3">
          <p className="text-sm text-text-soft">
            Relatório enviado. Baixe o PDF para mandar no WhatsApp. O link
            permanece disponível até completar 24 horas.
          </p>
          <Button
            type="button"
            variant="primary"
            className="w-full"
            onClick={() =>
              printAsBrandPdf({
                propertyName: data.property.name,
                reportType: BRAND_REPORT_TYPES.SUPERVISION,
                date: new Date(data.reportDate),
              })
            }
          >
            Baixar / compartilhar PDF
          </Button>
        </div>
        <SupervisionReportView
          propertyName={data.property.name}
          reportDate={data.reportDate}
          shift={data.report.shift}
          responsibleName={data.report.responsibleName}
          responsibleRole={data.report.responsibleRole}
          responsibleTime={data.report.responsibleTime}
          submittedAt={data.report.createdAt}
          payload={data.report.payload}
          template={data.report.template || data.template}
        />
      </Frame>
    );
  }

  return (
    <Frame>
      <SupervisionForm
        token={token}
        propertyName={data.property.name}
        reportDate={data.reportDate}
        expiresAt={data.expiresAt}
        template={data.template}
        previousMeters={data.previousMeters}
        carriedIssues={data.carriedIssues}
        draft={data.draft}
        onSubmitted={() => void load()}
      />
      <p className="no-print text-[11px] text-text-muted text-center mt-2">
        {formatDateBR(data.reportDate)} · envio único · válido até o fim das 24 horas
      </p>
    </Frame>
  );
}
