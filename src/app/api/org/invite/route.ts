import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "crypto";
import { requireAdmin } from "@/lib/apiAuth";
import { prisma } from "@/lib/prisma";
import { sendInviteEmail } from "@/lib/email";

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(request);
  if (!auth.ok) return auth.response!;

  const { email, role } = (await request.json()) as {
    email: string;
    role?: string;
  };

  if (!email?.trim()) {
    return NextResponse.json(
      { error: "Informe o e-mail." },
      { status: 400 }
    );
  }

  if (!auth.orgId) {
    return NextResponse.json(
      { error: "Nenhuma organização ativa." },
      { status: 400 }
    );
  }

  const existing = await prisma.orgInvite.findFirst({
    where: {
      organizationId: auth.orgId,
      email: email.toLowerCase().trim(),
      acceptedAt: null,
      expiresAt: { gt: new Date() },
    },
  });

  if (existing) {
    return NextResponse.json(
      { error: "Já existe um convite pendente para este e-mail." },
      { status: 409 }
    );
  }

  const alreadyMember = await prisma.orgMember.findFirst({
    where: {
      organizationId: auth.orgId,
      user: { email: email.toLowerCase().trim() },
    },
  });

  if (alreadyMember) {
    return NextResponse.json(
      { error: "Este e-mail já é membro da organização." },
      { status: 409 }
    );
  }

  const token = randomBytes(32).toString("hex");
  const invite = await prisma.orgInvite.create({
    data: {
      organizationId: auth.orgId,
      email: email.toLowerCase().trim(),
      role: role || "MEMBER",
      token,
      expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000), // 48h
    },
  });

  const org = await prisma.organization.findUnique({
    where: { id: auth.orgId },
    select: { name: true },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const inviteLink = `${baseUrl}/invite/${token}`;

  try {
    await sendInviteEmail(
      email.toLowerCase().trim(),
      auth.user!.name,
      org?.name || "Sindico Pro",
      inviteLink
    );
  } catch {
    // Non-blocking
  }

  return NextResponse.json({ id: invite.id, email: invite.email });
}
