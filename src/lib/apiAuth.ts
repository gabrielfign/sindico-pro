import { NextRequest, NextResponse } from "next/server";
import { validateSession, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export interface AuthResult {
  ok: boolean;
  user?: SessionUser;
  orgId?: string;
  response?: NextResponse;
}

/**
 * Extracts Bearer token, validates session, and ensures the user
 * belongs to at least one organization.
 */
export async function requireAuth(request: NextRequest): Promise<AuthResult> {
  const authHeader = request.headers.get("Authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (!token) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Não autenticado." },
        { status: 401 }
      ),
    };
  }

  const user = await validateSession(token);

  if (!user) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Sessão expirada." },
        { status: 401 }
      ),
    };
  }

  return {
    ok: true,
    user,
    orgId: user.currentOrgId ?? undefined,
  };
}

/**
 * Requires ADMIN or OWNER role in the current organization.
 */
export async function requireAdmin(request: NextRequest): Promise<AuthResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;

  if (auth.user!.currentOrgRole !== "ADMIN" && auth.user!.currentOrgRole !== "OWNER") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Acesso restrito a administradores." },
        { status: 403 }
      ),
    };
  }

  return auth;
}

/**
 * Requires OWNER role in the current organization.
 */
export async function requireOwner(request: NextRequest): Promise<AuthResult> {
  const auth = await requireAuth(request);
  if (!auth.ok) return auth;

  if (auth.user!.currentOrgRole !== "OWNER") {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Acesso restrito ao proprietário da organização." },
        { status: 403 }
      ),
    };
  }

  return auth;
}

/**
 * Checks if the authenticated user's organization plan allows a feature.
 */
export async function checkPlanFeature(
  orgId: string,
  feature: "ai" | "supervision" | "mobile"
): Promise<{ allowed: boolean; plan: string }> {
  const org = await prisma.organization.findUnique({
    where: { id: orgId },
    select: { plan: true, trialEndsAt: true },
  });

  if (!org) return { allowed: false, plan: "none" };

  // Trial has all features
  if (org.plan === "trial") {
    const trialActive = org.trialEndsAt && org.trialEndsAt > new Date();
    return { allowed: !!trialActive, plan: "trial" };
  }

  const featureMap: Record<string, string[]> = {
    starter: [],
    professional: ["ai", "supervision", "mobile"],
    enterprise: ["ai", "supervision", "mobile"],
  };

  const allowed = featureMap[org.plan]?.includes(feature) ?? false;
  return { allowed, plan: org.plan };
}
