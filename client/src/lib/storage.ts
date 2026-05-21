import type { AuthSession } from '../types'
import { readAccessTokenClaims } from './sessionExpiry'

export const SESSION_STORAGE_KEY = 'familycircle_session' as const
export const ACTIVE_FAMILY_STORAGE_KEY = 'familycircle_activeFamilyId' as const

function parseAndValidateSession(raw: string): AuthSession | null {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (
      typeof parsed !== 'object' ||
      parsed === null ||
      typeof (parsed as { token: unknown }).token !== 'string' ||
      typeof (parsed as { user: unknown }).user !== 'object' ||
      (parsed as { user: unknown }).user === null
    ) {
      return null
    }
    const session = parsed as AuthSession
    if (typeof session.token !== 'string' || !session.token.trim()) {
      return null
    }
    const u = session.user
    if (
      typeof u.id !== 'string' ||
      typeof u.email !== 'string' ||
      typeof u.displayName !== 'string' ||
      typeof u.createdAt !== 'string' ||
      (u.role !== 'PARENT' && u.role !== 'CHILD')
    ) {
      return null
    }
    const claims = readAccessTokenClaims(session.token)
    if (!claims) return null
    if (u.id !== claims.sub || u.role !== claims.role) return null
    return session
  } catch {
    return null
  }
}

export function loadSession(): AuthSession | null {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY)
  if (!raw) return null
  return parseAndValidateSession(raw)
}

/** Removes session (and active family) if JSON is corrupt, JWT invalid/expired, or user claims disagree with the token. */
export function purgeInvalidSessionFromStorage(): boolean {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY)
  if (!raw) return false
  if (parseAndValidateSession(raw) !== null) return false
  localStorage.removeItem(SESSION_STORAGE_KEY)
  localStorage.removeItem(ACTIVE_FAMILY_STORAGE_KEY)
  return true
}

export function persistSession(session: AuthSession): void {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_STORAGE_KEY)
  localStorage.removeItem(ACTIVE_FAMILY_STORAGE_KEY)
}

export function getActiveFamilyId(): string | null {
  return localStorage.getItem(ACTIVE_FAMILY_STORAGE_KEY)
}

export function setActiveFamilyId(familyId: string | null): void {
  if (!familyId) {
    localStorage.removeItem(ACTIVE_FAMILY_STORAGE_KEY)
    return
  }
  localStorage.setItem(ACTIVE_FAMILY_STORAGE_KEY, familyId)
}
