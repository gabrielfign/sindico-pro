"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  clearSession,
  getSessionUser,
  SessionUser,
} from "@/lib/authClient";
import Avatar from "@/components/ui/Avatar";

interface NavLink {
  href: string;
  label: string;
  icon: React.ReactNode;
}

const LINKS: NavLink[] = [
  {
    href: "/dashboard",
    label: "Início",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: "/empreendimentos",
    label: "Empreendimentos",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
      </svg>
    ),
  },
  {
    href: "/demandas",
    label: "Demandas",
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
      </svg>
    ),
  },
];

/**
 * Cabeçalho superior. Por padrão é fixo (`sticky top-0`); páginas que
 * rolam com o cabeçalho junto (ex.: supervisão, como no original)
 * passam `sticky={false}`.
 */
export default function Navbar({ sticky = true }: { sticky?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    setUser(getSessionUser());

    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleLogout = async () => {
    try {
      const token = localStorage.getItem("sp_token");
      if (token) {
        await fetch("/api/auth/logout", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch {
      // Logout local continua mesmo se o servidor falhar.
    } finally {
      clearSession();
      router.push("/login");
    }
  };

  const firstName = user?.name?.split(" ")[0] || "";

  const isActive = (href: string) => {
    if (!pathname) return false;
    if (href === "/dashboard") return pathname === "/dashboard";
    return pathname.startsWith(href);
  };

  return (
    <nav
      className={`${
        sticky ? "sticky top-0 z-50" : "relative"
      } transition-all duration-300 ease-brand ${
        scrolled
          ? "bg-white/85 backdrop-blur-md border-b border-bg-soft shadow-card"
          : "bg-white border-b border-bg-soft/60"
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14">
          {/* Brand */}
          <Link
            href="/dashboard"
            className="flex items-center gap-2 shrink-0"
            aria-label="Sindico Pro — Início"
          >
            <div className="w-8 h-8 rounded-lg bg-brand-500 flex items-center justify-center text-white font-bold text-sm shadow-brand">
              SP
            </div>
            <span className="text-lg font-bold text-navy hidden sm:block">
              Sindico <span className="text-brand-500">Pro</span>
            </span>
          </Link>

          {/* Center nav */}
          {user && (
            <ul className="hidden md:flex items-center gap-1">
              {LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`relative flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors duration-300 ease-brand focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 focus-visible:ring-offset-2 focus-visible:ring-offset-white ${
                        active
                          ? "text-navy"
                          : "text-text-soft hover:text-navy"
                      }`}
                    >
                      {link.icon}
                      {link.label}
                      {active && (
                        <span
                          aria-hidden
                          className="absolute left-3 right-3 -bottom-[1px] h-[2px] bg-brand-500 rounded-full"
                        />
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}

          {/* Right cluster */}
          <div className="flex items-center gap-3">
            {user && (
              <div className="hidden md:flex items-center gap-2.5">
                <Avatar name={user.name} src={user.avatarUrl} size="sm" />
                <span className="text-sm text-text-soft">
                  Olá,{" "}
                  <span className="font-medium text-navy">{firstName}</span>
                </span>
              </div>
            )}
            {user && (
              <button
                onClick={handleLogout}
                className="text-xs font-semibold tracking-wide uppercase text-text-soft hover:text-critical transition-colors duration-300 ease-brand px-2 py-1 rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-critical/50 focus-visible:ring-offset-2 focus-visible:ring-offset-white"
                aria-label="Sair"
              >
                Sair
              </button>
            )}
          </div>
        </div>

        {/* Mobile nav */}
        {user && (
          <div className="md:hidden -mt-1 pb-2">
            <ul className="flex items-center gap-1 overflow-x-auto">
              {LINKS.map((link) => {
                const active = isActive(link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-[12px] font-medium rounded-lg transition-colors duration-300 ease-brand ${
                        active
                          ? "bg-navy text-white"
                          : "bg-bg-soft text-text-soft hover:text-navy"
                      }`}
                    >
                      {link.icon}
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </nav>
  );
}
