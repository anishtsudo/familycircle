const MINUTE_MS = 60_000
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

/**
 * Human-readable "Updated …" label for a child's last shared location time.
 * @param iso - `createdAt` ISO string from the API
 * @param nowMs - Current time (injectable for tests)
 */
export function formatLocationUpdatedRelative(
  iso: string,
  nowMs: number = Date.now(),
): string {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) {
    return 'Updated time unknown'
  }
  const diff = Math.max(0, nowMs - t)

  if (diff < MINUTE_MS) {
    return 'Updated just now'
  }
  if (diff < HOUR_MS) {
    const minutes = Math.floor(diff / MINUTE_MS)
    return `Updated ${minutes} minute${minutes === 1 ? '' : 's'} ago`
  }
  if (diff < DAY_MS) {
    const hours = Math.floor(diff / HOUR_MS)
    return `Updated ${hours} hour${hours === 1 ? '' : 's'} ago`
  }
  if (diff < 7 * DAY_MS) {
    const days = Math.floor(diff / DAY_MS)
    return `Updated ${days} day${days === 1 ? '' : 's'} ago`
  }

  const then = new Date(t)
  const now = new Date(nowMs)
  const sameYear = then.getFullYear() === now.getFullYear()
  return `Updated on ${then.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' as const }),
  })}`
}
