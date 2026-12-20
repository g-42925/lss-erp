export function getServiceOrderRange(
  contractType?: string,
  periodStart?: string | Date | null,
  periodEnd?: string | Date | null,
  fallbackRange: number = 1
): number {
  const fallback = Number(fallbackRange) > 0 ? Math.floor(Number(fallbackRange)) : 1

  if (contractType === "One Time") return 1

  const start = periodStart ? new Date(periodStart) : null
  const end = periodEnd ? new Date(periodEnd) : null

  if (
    !start ||
    !end ||
    Number.isNaN(start.getTime()) ||
    Number.isNaN(end.getTime())
  ) {
    return fallback
  }

  const days = (end.getTime() - start.getTime()) / 86400000
  if (days <= 0) return 1

  return Math.max(1, Math.round(days / 30.4375))
}
