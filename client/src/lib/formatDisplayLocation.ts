/**
 * Title-case words for place labels (simple heuristic; keeps hyphens).
 */
function titleCaseWords(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word
        .split('-')
        .map((part) =>
          part.length === 0
            ? part
            : part.charAt(0).toUpperCase() + part.slice(1).toLowerCase(),
        )
        .join('-'),
    )
    .join(' ')
}

/**
 * Normalize stored `city` (may be `"City, ST"` or a single place name) for display.
 */
export function formatSharedLocationLine(cityRaw: string): string {
  const raw = cityRaw.trim()
  if (!raw || raw.toLowerCase() === 'unknown') {
    return ''
  }

  const segments = raw.split(',').map((p) => p.trim()).filter(Boolean)
  if (segments.length >= 2) {
    const region = segments[segments.length - 1]
    const locality = segments.slice(0, -1).join(', ')
    const regionFmt = /^[A-Za-z]{2}$/.test(region)
      ? region.toUpperCase()
      : titleCaseWords(region)
    return `${titleCaseWords(locality)}, ${regionFmt}`
  }

  return titleCaseWords(raw)
}

/**
 * Primary line for parents: place label or a friendly fallback when geocode missed.
 */
export function formatChildLocationPlace(
  cityRaw: string,
  latitude: number,
  longitude: number,
): string {
  const line = formatSharedLocationLine(cityRaw)
  if (line) return line
  const lat = latitude.toFixed(3)
  const lon = longitude.toFixed(3)
  return `Shared pin (${lat}°, ${lon}°)`
}
