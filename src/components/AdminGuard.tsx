"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSessionUser, type SessionUser } from "@/lib/authClient";

/**
 * AdminGuard — equivalente por org/papel ao AdminGuard do SYNDIC-APP.
 *
 * Só OWNER/ADMIN da organização atual passam; demais papéis (MEMBER) e
 * visitantes veem a mensagem de acesso restrito em vez do conteúdo.
 * A proteção de verdade vive nas API routes (`requireAdmin`); este
 * componente é só a guarda de UI.
 */
export default function AdminGuard({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setUser(getSessionUser());
    setLoaded(true);
  }, []);

  if (!loaded) return null;

  const isAdmin =
    user?.currentOrgRole === "OWNER" || user?.currentOrgRole === "ADMIN";

  if (!isAdmin) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="max-w-md mx-auto bg-white border border-bg-soft rounded-2xl shadow-card p-8 text-center">
          <h1 className="text-lg font-bold text-navy mb-2">
            Acesso restrito
          </h1>
          <p className="text-sm text-text-soft mb-6">
            Esta área é exclusiva para administradores da organização.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-2.5 rounded-xl shadow-brand"
          >
            Voltar ao painel
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
