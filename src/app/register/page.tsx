"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { setSession } from "@/lib/authClient";
import Link from "next/link";

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [orgName, setOrgName] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, orgName }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao criar conta.");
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
          <p className="text-text-soft mt-2">Crie sua conta e experimente grátis por 7 dias</p>
          <p className="font-display italic text-text-soft mt-1">
            com mais calma — e a mesma força.
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-card border border-bg-soft p-8">
          <h2 className="text-xl font-semibold text-navy mb-6">Criar conta</h2>

          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
              {error}
            </div>
          )}

          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label htmlFor="name" className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
                Seu nome
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="João Silva"
                className="mt-1.5 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              />
            </div>

            <div>
              <label htmlFor="org" className="text-xs font-semibold tracking-[0.18em] uppercase text-brand-600">
                Nome da sua empresa
              </label>
              <input
                id="org"
                type="text"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
                placeholder="Gestão Silva Sindicância"
                className="mt-1.5 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              />
            </div>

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
                placeholder="joao@gestaosilva.com.br"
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
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="mt-1.5 w-full px-3 py-2.5 border border-bg-soft rounded-xl text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-bg"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium px-5 py-3 rounded-xl shadow-brand hover:-translate-y-0.5 transition-all duration-300 ease-brand disabled:opacity-60"
            >
              {submitting ? "Criando…" : "Criar conta e começar trial"}
            </button>

            <div className="bg-brand-50 rounded-xl p-3 text-center">
              <p className="text-xs text-brand-700 font-medium">
                7 dias grátis com todas as funcionalidades. Sem cartão de crédito.
              </p>
            </div>
          </form>

          <div className="mt-6 pt-6 border-t border-bg-soft">
            <p className="text-sm text-text-soft text-center">
              Já tem conta?{" "}
              <Link href="/login" className="text-brand-600 font-medium hover:text-brand-700 transition-all duration-300 ease-brand">
                Entrar
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
