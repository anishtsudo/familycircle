import axios from 'axios'
import type { AxiosError } from 'axios'

export const GENERIC_CLIENT_ERROR_MESSAGE =
  'Something went wrong. Please try again.'

/** Populated client-side after failed responses (see `api.ts` interceptor). */
export type AxiosErrorWithSafeMessage = AxiosError & {
  userSafeMessage?: string
}

type ApiIssues = {
  fieldErrors?: { [field: string]: string[] | undefined }
}

type ApiEnvelope = {
  message?: unknown
  code?: unknown
  detail?: unknown
  issues?: unknown
}

function asRecord(value: unknown): ApiEnvelope | null {
  if (typeof value !== 'object' || value === null) return null
  return value as ApiEnvelope
}

/** True when API text likely came from infrastructure / ORM leaks (never show raw). */
function looksLikeLeak(text: string): boolean {
  const s = text.toLowerCase()
  return (
    s.includes('prisma') ||
    s.includes('postgresql') ||
    s.includes('postgres') ||
    s.includes('sqlite') ||
    s.includes('$queryraw') ||
    s.includes('\ninvalid `') ||
    /\bp20\d\d\b/.test(s) ||
    s.includes('server misconfigured')
  )
}

function formatValidationIssues(data: unknown): string | null {
  const root = asRecord(data)
  if (!root?.issues) return null
  const issues = root.issues
  if (typeof issues !== 'object' || issues === null || !('fieldErrors' in issues))
    return null
  const fieldErrors = (issues as ApiIssues).fieldErrors
  if (typeof fieldErrors !== 'object' || fieldErrors === null) return null
  const parts: string[] = []
  for (const [field, msgs] of Object.entries(fieldErrors)) {
    if (Array.isArray(msgs) && msgs.length > 0 && typeof msgs[0] === 'string') {
      parts.push(`${field}: ${msgs.join(', ')}`)
    }
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

function coerceMessage(candidate: unknown, status?: number): string | null {
  if (typeof candidate !== 'string') return null
  const m = candidate.trim()
  if (!m) return null
  if (looksLikeLeak(m)) {
    return status !== undefined && status >= 400 && status < 500 ? m : null
  }
  return m
}

function envelopeMessage(data: unknown, status?: number): string | null {
  const o = asRecord(data)
  if (!o?.message) return null
  return coerceMessage(o.message, status)
}

/**
 * Narrow development-only diagnostics from `/api` (must never be echoed in prod UI).
 */
function devDetail(err: AxiosErrorWithSafeMessage): string | undefined {
  if (!import.meta.env.DEV) return undefined
  const o = asRecord(err.response?.data)
  if (typeof o?.detail !== 'string' || !o.detail.trim()) return undefined
  if (looksLikeLeak(o.detail)) return undefined
  return o.detail.trim().slice(0, 500)
}

function computeAxiosApiErrorMessage(err: AxiosErrorWithSafeMessage): string {
  const status = err.response?.status
  const data = err.response?.data

  const validation = formatValidationIssues(data)
  if (validation) return validation

  const hinted = envelopeMessage(data, status)
  if (hinted) {
    if (status === 403)
      return `${hinted} You may be signed in as the wrong role or not a member of this household.`
    if (status === 401) return `${hinted} Try signing in again.`
    return hinted
  }

  if (status === 404) {
    return 'That resource was not found. Check the URL or whether the API is running.'
  }
  if (status === 401) {
    return 'You are not signed in, or your session is no longer valid. Please sign in again.'
  }
  if (status === 403) {
    return 'You do not have permission for this action.'
  }
  if (status === 409) {
    return 'This action conflicts with the current state — for example, that email might already have an account.'
  }
  if (status === 503) {
    return 'The service is temporarily unavailable. Please try again shortly.'
  }
  if (status !== undefined && status >= 500) {
    const extra = devDetail(err)
    return extra ? `${GENERIC_CLIENT_ERROR_MESSAGE} (${extra})` : GENERIC_CLIENT_ERROR_MESSAGE
  }
  if (err.code === 'ECONNABORTED') {
    return 'The request timed out. Try again in a moment.'
  }
  if (!err.response && err.request) {
    return 'Network error — check your connection and that the API is reachable.'
  }

  const raw = err.message?.trim() ?? ''
  if (raw && !looksLikeLeak(raw)) return raw
  return GENERIC_CLIENT_ERROR_MESSAGE
}

/**
 * Read a single safe string describing an API failure. Prefer validation copy;
 * sanitize anything that resembles database / infrastructure output.
 */
export function getApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const ax = err as AxiosErrorWithSafeMessage
    if (typeof ax.userSafeMessage === 'string' && ax.userSafeMessage.trim()) {
      return ax.userSafeMessage.trim()
    }
    return computeAxiosApiErrorMessage(ax)
  }

  if (err instanceof Error) {
    const m = err.message.trim()
    if (m && !looksLikeLeak(m)) return m
    return GENERIC_CLIENT_ERROR_MESSAGE
  }

  return GENERIC_CLIENT_ERROR_MESSAGE
}

/** Response interceptor helper: attach `userSafeMessage` before handlers read the error. */
export function attachUserSafeMessageToAxiosError(err: unknown): void {
  if (!axios.isAxiosError(err)) return
  const ax = err as AxiosErrorWithSafeMessage
  ax.userSafeMessage = computeAxiosApiErrorMessage(ax)
}
