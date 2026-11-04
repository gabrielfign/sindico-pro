import { prisma } from "@/lib/prisma";
import { randomBytes, createHash } from "crypto";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  jobTitle: string | null;
  phone: string | null;
  currentOrgId: string | null;
  currentOrgRole: string | null;
}

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string): Promise<string> {
  const raw = randomBytes(32).toString("hex");
  const hashed = hashToken(raw);

  await prisma.session.create({
    data: {
      userId,
      token: hashed,
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
    },
  });

  return raw;
}

export async function validateSession(
  rawToken: string
): Promise<SessionUser | null> {
  const hashed = hashToken(rawToken);

  const session = await prisma.session.findUnique({
    where: { token: hashed },
    include: {
      user: {
        include: {
          memberships: {
            include: { organization: true },
            take: 1,
            orderBy: { createdAt: "desc" },
          },
        },
      },
    },
  });

  if (!session) return null;
  if (session.expiresAt < new Date()) {
    await prisma.session.delete({ where: { id: session.id } }).catch(() => {});
    return null;
  }

  const membership = session.user.memberships[0] ?? null;

  return {
    id: session.user.id,
    name: session.user.name,
    email: session.user.email,
    avatarUrl: session.user.avatarUrl,
    jobTitle: session.user.jobTitle,
    phone: session.user.phone,
    currentOrgId: membership?.organizationId ?? null,
    currentOrgRole: membership?.role ?? null,
  };
}

export async function destroySession(rawToken: string): Promise<void> {
  const hashed = hashToken(rawToken);
  await prisma.session.deleteMany({ where: { token: hashed } });
}

export function generateMagicToken(): { raw: string; hash: string; expires: Date } {
  const raw = randomBytes(32).toString("hex");
  const hash = hashToken(raw);
  const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 min
  return { raw, hash, expires };
}

export async function validateMagicToken(raw: string): Promise<string | null> {
  const hash = hashToken(raw);

  const user = await prisma.user.findFirst({
    where: {
      magicToken: hash,
      magicTokenExp: { gt: new Date() },
    },
  });

  if (!user) return null;

  await prisma.user.update({
    where: { id: user.id },
    data: {
      magicToken: null,
      magicTokenExp: null,
      emailVerified: user.emailVerified ?? new Date(),
    },
  });

  return user.id;
}
