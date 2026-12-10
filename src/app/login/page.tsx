"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { setSession, clearSession, getStoredToken } from "@/lib/authClient";
import Link from "next/link";

const ERROR_MESSAGES: Record<string, string> = {
  invalid_link: "Link inválido. Solicite um novo link de acesso.",
  expired_link: "Este link expirou. Solicite um novo link de acesso.",
};

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const errCode = params.get("error");
    if (errCode) setError(ERROR_MESSAGES[errCode] || "Erro no login.");

    const magicToken = params.get("magic_token");
    if (magicToken) {
      fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${magicToken}` },
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((user) => {
          if (user) {
            setSession(magicToken, user);
            router.push("/dashboard");
          } else {
            setError("Link expirado. Solicite um novo.");
          }
        });
    }
  }, [params, router]);

  useEffect(() => {
    const token = getStoredToken();
    if (token) {
      fetch("/api/auth/me", {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => {
        if (r.ok) router.push("/dashboard");
        else clearSession();
      });
    }
  }, [router]);

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao entrar.");
        return;
      }
      setSession(data.token, data.user);
      router.push("/dashboard");
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao enviar link.");
        return;
      }
      setSuccess("Enviamos um link de acesso para o seu e-mail. Verifique sua caixa de entrada.");
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-bg px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-brand-500 flex items-center justify-center shadow-brand">
            <span className="text-white font-bold text-2xl">P</span>
          </div>
          <h1 className="text-3xl font-semibold text-navy tracking-tight">
            Parecer
          </h1>
          <p className="text-text-soft mt-2">gestão para síndicos profissionais</p>
          <p className="font-display italic text-text-soft mt-1">
            com mais calma — e a mesma força.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-card border border-bg-soft p-8">
          <h2 className="text-xl font-semibold text-navy mb-2">Entrar</h2>

          <div className="flex gap-2 mb-6">
            <button
              onClick={() => { setMode("password"); setError(""); setSuccess(""); }}
              className={`flex-1 py-2 text-sm rounded-xl font-medium transition-all duration-300 ease-brand ${
                mode === "password"
                  ? "bg-brand-50 text-brand-700 border border-brand-200"
                  : "text-text-soft hover:text-text border border-bg-soft"
              }`}
            >
              E-mail e senha
            </button>
            <button
              onClick={() => { setMode("magic"); setError(""); setSuccess(""); }}
              className={`flex-1 py-2 text-sm rounded-xl font-medium transition-all duration-300 ease-brand ${
                mode === "magic"
                  ? "bg-brand-50 text-brand-700 border border-brand-200"
                  : "text-text-soft hover:text-text border border-bg-soft"
              }`}
            >
              Link mágico
            </button>
          </div>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-4 p-3 bg-brand-50 border border-brand-200 rounded-xl text-sm text-brand-700">
              {success}
            </div>
          )}

          {mode === "password" ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label htmlFor="email" className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
                  E-mail
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="mt-1.5 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                />
              </div>
              <div>
                <label htmlFor="password" className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
                  Senha
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  className="mt-1.5 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-3 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand disabled:opacity-60"
              >
                {submitting ? "Entrando…" : "Entrar"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleMagicLink} className="space-y-4">
              <p className="text-sm text-text-soft mb-2">
                Prefere entrar sem senha? Enviamos um link de acesso para o
                seu e-mail.
              </p>
              <div>
                <label htmlFor="magic-email" className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
                  E-mail
                </label>
                <input
                  id="magic-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="seu@email.com"
                  className="mt-1.5 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-3 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand disabled:opacity-60"
              >
                {submitting ? "Enviando…" : "Enviar link de acesso"}
              </button>
            </form>
          )}

          <div className="mt-6 pt-6 border-t border-bg-soft">
            <p className="text-sm text-text-soft text-center">
              Não tem conta?{" "}
              <Link href="/register" className="text-brand-600 font-medium hover:text-brand-700 transition-all duration-300 ease-brand">
                Experimente grátis por 7 dias
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
