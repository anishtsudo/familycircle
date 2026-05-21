/**
 * Best-effort city label from coordinates (OpenStreetMap Nominatim).
 * Returns empty string if the response has no usable address.
 * Throws on network failure or non-OK HTTP (caller should show a friendly error and offer retry).
 */
export async function reverseGeocodeCity(
  latitude: number,
  longitude: number,
  signal?: AbortSignal,
): Promise<string> {
  const url = new URL('https://nominatim.openstreetmap.org/reverse')
  url.searchParams.set('lat', String(latitude))
  url.searchParams.set('lon', String(longitude))
  url.searchParams.set('format', 'json')

  const res = await fetch(url.toString(), {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return ''

  const data = (await res.json()) as {
    address?: {
      city?: string
      town?: string
      village?: string
      municipality?: string
      county?: string
      state?: string
      /** Often present for US results */
      state_code?: string
      /** e.g. `US-TX` */
      'ISO3166-2-lvl4'?: string
    }
  }
  const a = data.address
  if (!a) return ''

  const place =
    a.city ??
    a.town ??
    a.village ??
    a.municipality ??
    a.county ??
    ''

  const placeTrim = place.trim()
  const stateCode =
    (a.state_code && String(a.state_code).trim().toUpperCase()) ||
    extractRegionCodeFromIso3166(a['ISO3166-2-lvl4'])

  if (placeTrim && stateCode && /^[A-Z]{2}$/.test(stateCode)) {
    return `${placeTrim}, ${stateCode}`
  }

  return placeTrim || a.state?.trim() || ''
}

function extractRegionCodeFromIso3166(iso: string | undefined): string {
  if (!iso || typeof iso !== 'string') return ''
  const last = iso.split('-').pop() ?? ''
  return /^[A-Za-z]{2}$/.test(last) ? last.toUpperCase() : ''
}
