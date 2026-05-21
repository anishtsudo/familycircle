/** Thrown when `navigator.geolocation` is missing (unsupported browser / insecure context). */
export class GeolocationUnsupportedError extends Error {
  override readonly name = 'GeolocationUnsupportedError'
  constructor() {
    super(
      'This browser does not support location. Try Chrome, Safari, or Edge, or check that you are on a secure (https) page.',
    )
  }
}

export type GeolocationPermissionQueryState = 'granted' | 'denied' | 'prompt' | 'unknown'

/** Whether the Geolocation API exists (does not guarantee permission). */
export function isGeolocationSupported(): boolean {
  return typeof navigator !== 'undefined' && Boolean(navigator.geolocation)
}

/**
 * Best-effort read of location permission without prompting.
 * Returns `unknown` when the Permissions API is missing or rejects (common on some Safari versions).
 */
export async function queryGeolocationPermission(): Promise<GeolocationPermissionQueryState> {
  if (typeof navigator === 'undefined' || !navigator.permissions?.query) {
    return 'unknown'
  }
  try {
    const status = await navigator.permissions.query({
      name: 'geolocation' as PermissionName,
    })
    const { state } = status
    if (state === 'granted' || state === 'denied' || state === 'prompt') {
      return state
    }
    return 'unknown'
  } catch {
    return 'unknown'
  }
}

/** Promise wrapper around `navigator.geolocation.getCurrentPosition` (triggers permission prompt). */
export function getCurrentPositionPromise(
  options?: PositionOptions,
): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new GeolocationUnsupportedError())
      return
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: false,
      timeout: 20_000,
      maximumAge: 60_000,
      ...options,
    })
  })
}
