import type { HTMLAttributes, ReactNode } from "react";

/**
 * Card padrão da supervisão (variante default da origem, tokens brand).
 * O destino não tem um Card genérico em `ui/` — este fica escopado à
 * supervisão.
 */
export default function Card({
  children,
  className = "",
  ...rest
}: HTMLAttributes<HTMLDivElement> & { children: ReactNode }) {
  return (
    <div
      className={`bg-white border border-bg-soft shadow-card rounded-2xl p-5 md:p-6 ${className}`}
      {...rest}
    >
      {children}
    </div>
  );
}
