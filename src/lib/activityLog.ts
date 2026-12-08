/** Ordena relatórios pela data da visita. */
export function sortLogsByVisitDate<
  T extends { id: string; date: string | Date; createdAt?: string | Date },
>(logs: T[]): T[] {
  return [...logs].sort((a, b) => {
    const dateDiff = timeValue(b.date) - timeValue(a.date);
    if (dateDiff !== 0) return dateDiff;
    const createdDiff = timeValue(b.createdAt) - timeValue(a.createdAt);
    if (createdDiff !== 0) return createdDiff;
    return String(b.id).localeCompare(String(a.id));
  });
}

function timeValue(value: string | Date | null | undefined): number {
  if (value == null) return 0;
  const t = new Date(value).getTime();
  return Number.isFinite(t) ? t : 0;
}
