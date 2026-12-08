import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/apiAuth";
import {
  getOrCreateSupervisionTemplate,
  saveSupervisionTemplate,
} from "@/lib/supervisionConfig";
import { parseTemplate } from "@/lib/supervisionTemplate";

export const dynamic = "force-dynamic";

async function loadProperty(request: NextRequest, propertyId: string) {
  const auth = await requireAuth(request);
  if (!auth.ok) return { auth, property: null };
  const property = await prisma.property.findFirst({
    where: { id: propertyId, organizationId: auth.orgId },
    select: { id: true },
  });
  return { auth, property };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { auth, property } = await loadProperty(request, params.id);
  if (!auth.ok) return auth.response!;
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }
  const template = await getOrCreateSupervisionTemplate(property.id);
  return NextResponse.json({ template });
}

export async function PUT(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const { auth, property } = await loadProperty(request, params.id);
  if (!auth.ok) return auth.response!;
  if (!property) {
    return NextResponse.json(
      { error: "Empreendimento não encontrado." },
      { status: 404 }
    );
  }
  const body = await request.json().catch(() => ({}));
  const template = parseTemplate(body.template ?? body);
  const saved = await saveSupervisionTemplate(property.id, template);
  return NextResponse.json({ template: saved });
}
