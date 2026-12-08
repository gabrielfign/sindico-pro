import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import {
  isShareExpired,
  parseSnapshot,
} from "@/lib/reportShare";
import ShareLinkExpired from "@/components/reports/ShareLinkExpired";
import SharedReportView from "@/components/reports/SharedReportView";

type PageProps = {
  params: { token: string };
};

async function loadShare(token: string) {
  const clean = decodeURIComponent(token || "").trim();
  if (!clean || clean.length < 20) return null;

  return prisma.reportShareLink.findUnique({
    where: { token: clean },
    select: {
      id: true,
      snapshotJson: true,
      expiresAt: true,
      revokedAt: true,
      reportType: true,
    },
  });
}

export async function generateMetadata({
  params,
}: PageProps): Promise<Metadata> {
  const row = await loadShare(params.token);
  if (!row || isShareExpired(row.expiresAt, row.revokedAt)) {
    return {
      title: "Relatório indisponível | Sindico Pro",
      robots: { index: false, follow: false },
    };
  }
  const snapshot = parseSnapshot(row.snapshotJson);
  const title = snapshot
    ? `${snapshot.reportTitle} — ${snapshot.property.name}`
    : "Relatório compartilhado";
  return {
    title: `${title} | Sindico Pro`,
    description:
      "Relatório compartilhado pelo Sindico Pro — visualização somente leitura.",
    robots: { index: false, follow: false },
  };
}

/**
 * Página pública `/r/[token]` — snapshot do relatório, sem login nem chrome do app.
 */
export default async function PublicReportSharePage({ params }: PageProps) {
  const row = await loadShare(params.token);

  if (!row) {
    return <ShareLinkExpired reason="not_found" />;
  }

  if (isShareExpired(row.expiresAt, row.revokedAt)) {
    return <ShareLinkExpired reason="expired" />;
  }

  const snapshot = parseSnapshot(row.snapshotJson);
  if (!snapshot) {
    return <ShareLinkExpired reason="not_found" />;
  }

  void prisma.reportShareLink
    .update({
      where: { id: row.id },
      data: { accessCount: { increment: 1 } },
    })
    .catch(() => {});

  return (
    <SharedReportView
      snapshot={snapshot}
      expiresAt={row.expiresAt.toISOString()}
    />
  );
}
