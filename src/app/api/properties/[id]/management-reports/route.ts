import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";

/** Empreendimento da org da sessão ou null (404 p/ acesso cruzado). */
async function findPropertyInOrg(orgId: string | undefined, id: string) {
  if (!orgId) return null;
  return prisma.property.findFirst({
    where: { id, organizationId: orgId },
    select: {
      id: true,
      name: true,
      address: true,
      state: true,
      type: true,
      area: true,
      units: true,
      since: true,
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
  referenceMonth: number;
  referenceYear: number;
  createdAt: Date;
  updatedAt: Date;
  data: string;
}) {
  return {
    id: r.id,
    referenceMonth: r.referenceMonth,
    referenceYear: r.referenceYear,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    data: parseReportData(r.data),
  };
}

function validatePeriod(referenceMonth: unknown, referenceYear: unknown) {
  if (
    !Number.isInteger(referenceMonth) ||
    (referenceMonth as number) < 1 ||
    (referenceMonth as number) > 12 ||
    !Number.isInteger(referenceYear) ||
    (referenceYear as number) < 2000
  ) {
    return "Mês e ano de referência são obrigatórios (mês 1–12, ano a partir de 2000).";
  }
  return null;
}

/** Valida que `data` é JSON serializável (regra da origem: JSON livre validado por parse). */
function validateData(data: unknown): string | null {
  if (data === undefined || data === null) {
    return "Dados do relatório são obrigatórios.";
  }
  try {
    JSON.stringify(data);
  } catch {
    return "Dados do relatório inválidos.";
  }
  return null;
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.id);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const reports = await prisma.managementReport.findMany({
    where: { propertyId: property.id },
    orderBy: [{ referenceYear: "desc" }, { referenceMonth: "desc" }],
  });

  return NextResponse.json({
    property,
    reports: reports.map(serializeReport),
  });
}

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth.response!;

  const property = await findPropertyInOrg(auth.orgId, params.id);
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const { referenceMonth, referenceYear, data } = body as {
    referenceMonth?: unknown;
    referenceYear?: unknown;
    data?: unknown;
  };

  const periodError = validatePeriod(referenceMonth, referenceYear);
  if (periodError) {
    return NextResponse.json({ error: periodError }, { status: 400 });
  }
  const dataError = validateData(data);
  if (dataError) {
    return NextResponse.json({ error: dataError }, { status: 400 });
  }

  // Como na origem: POST faz upsert por (property, mês, ano) — criar de
  // novo no mesmo mês atualiza o relatório existente, não duplica.
  try {
    const saved = await prisma.managementReport.upsert({
      where: {
        propertyId_referenceMonth_referenceYear: {
          propertyId: property.id,
          referenceMonth: referenceMonth as number,
          referenceYear: referenceYear as number,
        },
      },
      update: { data: JSON.stringify(data) },
      create: {
        propertyId: property.id,
        referenceMonth: referenceMonth as number,
        referenceYear: referenceYear as number,
        data: JSON.stringify(data),
      },
    });
    return NextResponse.json(serializeReport(saved), { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Erro ao salvar o relatório." },
      { status: 400 }
    );
  }
}
