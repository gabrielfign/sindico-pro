import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { generateMagicToken } from "@/lib/auth";
import { sendMagicLinkEmail } from "@/lib/email";

export async function POST(request: NextRequest) {
  const { email } = (await request.json()) as { email: string };

  if (!email?.trim()) {
    return NextResponse.json(
      { error: "Informe o e-mail." },
      { status: 400 }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: email.toLowerCase().trim() },
  });

  // Always return success to prevent email enumeration
  if (!user) {
    return NextResponse.json({ ok: true });
  }

  const { raw, hash, expires } = generateMagicToken();

  await prisma.user.update({
    where: { id: user.id },
    data: { magicToken: hash, magicTokenExp: expires },
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const magicLink = `${baseUrl}/api/auth/magic-link/verify?token=${raw}`;

  try {
    await sendMagicLinkEmail(user.email, user.name, magicLink);
  } catch {
    return NextResponse.json(
      { error: "Algo não saiu como esperado. Nada foi perdido — tente novamente em um instante." },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
