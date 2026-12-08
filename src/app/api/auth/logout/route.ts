import { NextRequest, NextResponse } from "next/server";
import { destroySession } from "@/lib/auth";

/**
 * POST /api/auth/logout — destrói a sessão no servidor.
 *
 * O token vem no header `Authorization: Bearer <token>` (mesmo formato do
 * login). Idempotente: sem token ou com token já inválido, responde ok.
 */
export async function POST(request: NextRequest) {
  const authHeader = request.headers.get("Authorization");
  const token = authHeader?.replace("Bearer ", "");

  if (token) {
    await destroySession(token);
  }

  return NextResponse.json({ ok: true });
}
