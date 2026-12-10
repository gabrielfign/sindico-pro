/**
 * Monograma da marca Parecer — quadrado petróleo-ardósia com "P" branco.
 * Substitui o logo da origem em todos os pontos migrados (D5).
 */
export default function BrandMark({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const dims =
    size === "sm"
      ? "w-9 h-9 text-sm rounded-lg"
      : size === "lg"
        ? "w-16 h-16 text-2xl rounded-2xl"
        : "w-14 h-14 text-xl rounded-xl";
  return (
    <div
      className={`bg-brand-500 flex items-center justify-center text-white font-bold shadow-brand shrink-0 ${dims} ${className}`}
      aria-hidden
    >
      P
    </div>
  );
}
