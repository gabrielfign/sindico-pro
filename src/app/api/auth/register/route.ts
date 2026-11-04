import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { createSession } from "@/lib/auth";
import { sendWelcomeEmail } from "@/lib/email";

export async function POST(request: NextRequest) {
  const body = await request.json();
  const { name, email, password, orgName } = body as {
    name: string;
    email: string;
    password: string;
    orgName: string;
  };

  if (!name?.trim() || !email?.trim() || !password || !orgName?.trim()) {
    return NextResponse.json(
      { error: "Preencha todos os campos." },
      { status: 400 }
    );
  }

  if (password.length < 6) {
    return NextResponse.json(
      { error: "A senha deve ter pelo menos 6 caracteres." },
      { status: 400 }
    );
  }

  const existing = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  if (existing) {
    return NextResponse.json(
      { error: "Este e-mail já está cadastrado." },
      { status: 409 }
    );
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const slug = orgName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const slugExists = await prisma.organization.findUnique({ where: { slug } });
  const finalSlug = slugExists ? `${slug}-${Date.now().toString(36)}` : slug;

  const user = await prisma.user.create({
    data: {
      name: name.trim(),
      email: email.toLowerCase().trim(),
      passwordHash,
      emailVerified: new Date(),
    },
  });

  const org = await prisma.organization.create({
    data: {
      name: orgName.trim(),
      slug: finalSlug,
      plan: "trial",
      trialEndsAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      members: {
        create: {
          userId: user.id,
          role: "OWNER",
        },
      },
    },
  });

  const token = await createSession(user.id);

  try {
    await sendWelcomeEmail(user.email, user.name, org.name);
  } catch {
    // Non-blocking: user can still use the app
  }

  return NextResponse.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      jobTitle: user.jobTitle,
      phone: user.phone,
      currentOrgId: org.id,
      currentOrgRole: "OWNER",
    },
  });
}
