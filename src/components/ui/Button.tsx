"use client";

import type { ButtonHTMLAttributes, ReactNode } from "react";

type ButtonVariant = "primary" | "ghost";
type ButtonSize = "sm" | "md";

/**
 * Botão do design system (portado da origem, rebrandeado p/ tokens brand).
 * Variantes usadas pelos modais e páginas de relatório migrados.
 */
export default function Button({
  variant = "primary",
  size = "md",
  iconLeft,
  className = "",
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  iconLeft?: ReactNode;
}) {
  const variantClass =
    variant === "primary"
      ? "bg-brand-600 hover:bg-brand-700 text-white shadow-brand"
      : "bg-white border border-bg-soft text-navy hover:border-brand-300 hover:text-brand-700";
  const sizeClass =
    size === "sm" ? "px-3 py-1.5 text-xs" : "px-4 py-2 text-sm";
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 font-semibold rounded-xl transition-all duration-300 ease-brand disabled:opacity-50 ${variantClass} ${sizeClass} ${className}`}
      {...rest}
    >
      {iconLeft}
      {children}
    </button>
  );
}
