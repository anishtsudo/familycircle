import { jwtDecode } from 'jwt-decode'
import type { JwtAccessPayload, UserRole } from '../types'

const SKEW_MS = 30_000

export function isAccessTokenExpired(token: string): boolean {
  try {
    const { exp } = jwtDecode<JwtAccessPayload>(token)
    // Treat missing or invalid `exp` as expired so we do not accept opaque strings as sessions.
    if (typeof exp !== 'number') return true
    return Date.now() >= exp * 1000 - SKEW_MS
  } catch {
    return true
  }
}

/**
 * Reads JWT claims without verifying the signature (verification is server-side).
 * Returns null if the token is expired, malformed, or missing required claims.
 */
export function readAccessTokenClaims(
  token: string,
): { sub: string; role: UserRole } | null {
  if (isAccessTokenExpired(token)) return null
  try {
    const d = jwtDecode<JwtAccessPayload>(token)
    if (typeof d.sub !== 'string' || !d.sub.trim()) return null
    if (d.role !== 'PARENT' && d.role !== 'CHILD') return null
    return { sub: d.sub, role: d.role }
  } catch {
    return null
  }
}
