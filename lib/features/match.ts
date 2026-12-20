/**
 * Cari link fitur terdaftar yang paling cocok untuk sebuah pathname.
 * Exact match atau prefix segmen (mis. /sales/invoice/123 -> /sales/invoice).
 */
export function findFeatureLink(
  featureLinks: string[],
  pathname: string
): string | null {
  if (!featureLinks?.length) return null
  const normalized =
    pathname.length > 1 && pathname.endsWith("/")
      ? pathname.slice(0, -1)
      : pathname

  let match: string | null = null
  for (const link of featureLinks) {
    if (normalized === link || normalized.startsWith(link + "/")) {
      if (!match || link.length > match.length) match = link
    }
  }
  return match
}
