import { NextRequest, NextResponse } from "next/server";
import { requireAuth, requireAdmin } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

/** Relatório cujo imóvel pertence à org da sessão ou null (404 p/ acesso cruzado). */
async function findReportInOrg(orgId: string | undefined, reportId: string) {
  if (!orgId) return null;
  return prisma.managementReport.findFirst({
    where: { id: reportId, property: { organizationId: orgId } },
    include: {
      property: { select: { id: true, name: true } },
    },
  });
}

/** `data` é String no Prisma (JSON serializado, como na origem). */
function parseReportData(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function serializeReport(r: {
  id: string;
  propertyId: string;
  referenceMonth: number;
  referenceYear: number;
  data: string;
  property: { id: string; name: string };
}) {
  return {
    id: r.id,
    propertyId: r.propertyId,
    propertyName: r.property.name,
    referenceMonth: r.referenceMonth,
    referenceYear: r.referenceYear,
    data: parseReportData(r.data),
  };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { reportId: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const report = await findReportInOrg(auth.orgId, params.reportId);
  if (!report) {
    return NextResponse.json(
      { error: "Relatório não encontrado." },
      { status: 404 }
    );
  }

  return NextResponse.json(serializeReport(report));
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { reportId: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const report = await findReportInOrg(auth.orgId, params.reportId);
  if (!report) {
    return NextResponse.json(
      { error: "Relatório não encontrado." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const { referenceMonth, referenceYear, data } = body as {
    referenceMonth?: unknown;
    referenceYear?: unknown;
    data?: unknown;
  };

  const updateData: {
    referenceMonth?: number;
    referenceYear?: number;
    data?: string;
  } = {};
  if (referenceMonth !== undefined) {
    if (
      !Number.isInteger(referenceMonth) ||
      (referenceMonth as number) < 1 ||
      (referenceMonth as number) > 12
    ) {
      return NextResponse.json(
        { error: "Mês de referência inválido (1–12)." },
        { status: 400 }
      );
    }
    updateData.referenceMonth = referenceMonth as number;
  }
  if (referenceYear !== undefined) {
    if (
      !Number.isInteger(referenceYear) ||
      (referenceYear as number) < 2000
    ) {
      return NextResponse.json(
        { error: "Ano de referência inválido." },
        { status: 400 }
      );
    }
    updateData.referenceYear = referenceYear as number;
  }
  if (data !== undefined) {
    try {
      updateData.data = JSON.stringify(data);
    } catch {
      return NextResponse.json(
        { error: "Dados do relatório inválidos." },
        { status: 400 }
      );
    }
  }

  try {
    const updated = await prisma.managementReport.update({
      where: { id: report.id },
      data: updateData,
      include: { property: { select: { id: true, name: true } } },
    });
    return NextResponse.json(serializeReport(updated));
  } catch (e) {
    // Troca de mês/ano para uma competência que já existe (unique).
    if (
      typeof e === "object" &&
      e !== null &&
      "code" in e &&
      (e as { code?: string }).code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Já existe um relatório para este mês/ano." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao atualizar o relatório." },
      { status: 400 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { reportId: string } }
) {
  // Exclusão destrutiva só OWNER/ADMIN, como na origem (requireDeletePermission).
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const report = await findReportInOrg(auth.orgId, params.reportId);
  if (!report) {
    return NextResponse.json(
      { error: "Relatório não encontrado." },
      { status: 404 }
    );
  }

  try {
    await prisma.managementReport.delete({ where: { id: report.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "Erro ao excluir o relatório." },
      { status: 400 }
    );
  }
}
