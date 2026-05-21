import { create, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import { attachUserSafeMessageToAxiosError } from './errors'
import type {
  ChildLatestLocation,
  FamilyMemberRow,
  FamilySummary,
  HouseholdAuditLogEntry,
  SpendingRequest,
} from '../types'
import { loadSession } from './storage'

/**
 * - **Explicit `VITE_API_URL`:** always used (Production or when calling the API on another origin in dev).
 * - **Otherwise in dev (`import.meta.env.DEV`):** use relative URLs (`''`) so the browser stays on the
 *   Vite origin and **`/api` is proxied** (see root `vite.config.ts` → `VITE_PROXY_TARGET`).
 * - **Otherwise (prod build):** fallback to same-origin URLs (assume reverse proxy exposes `/api`) or set `VITE_API_URL` at build time.
 */
function resolveBaseURL(): string {
  const explicit = import.meta.env.VITE_API_URL?.trim().replace(/\/$/, '')
  if (explicit) return explicit
  if (import.meta.env.DEV) return ''
  return ''
}

export const api = create({
  baseURL: resolveBaseURL(),
  headers: { 'Content-Type': 'application/json' },
})

/** Reads token from persisted session (`localStorage` key `familycircle_session`). */
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = loadSession()?.token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response: AxiosResponse) => response,
  (err: unknown) => {
    attachUserSafeMessageToAxiosError(err)
    return Promise.reject(err)
  },
)

/** Helpers align with `server/src/routes` — paths are prefixed with `/api`. */
export const endpoints = {
  auth: {
    register: '/api/auth/register',
    login: '/api/auth/login',
    /** Session introspection: requires `Authorization: Bearer <access token>`. */
    me: '/api/auth/me',
  },
  families: {
    list: '/api/families',
    create: '/api/families',
    base: (familyId: string) => `/api/families/${familyId}`,
    members: (familyId: string) => `/api/families/${familyId}/members`,
    addChild: (familyId: string) => `/api/families/${familyId}/children`,
    spendingRequests: (familyId: string) => `/api/families/${familyId}/spending-requests`,
    spendingApprove: (familyId: string, requestId: string) =>
      `/api/families/${familyId}/spending-requests/${requestId}/approve`,
    spendingDeny: (familyId: string, requestId: string) =>
      `/api/families/${familyId}/spending-requests/${requestId}/deny`,
  },
  locations: {
    create: '/api/locations',
    childrenLatest: '/api/locations/children/latest',
    sharing: '/api/locations/sharing',
  },
  audit: {
    logs: '/api/audit/logs',
  },
}

export async function fetchMyFamilies(): Promise<FamilySummary[]> {
  const { data } = await api.get<{ families: FamilySummary[] }>(
    endpoints.families.list,
  )
  return data.families
}

export async function fetchFamilyMembers(
  familyId: string,
): Promise<FamilyMemberRow[]> {
  const { data } = await api.get<{ members: FamilyMemberRow[] }>(
    endpoints.families.members(familyId),
  )
  return data.members
}

export async function fetchSpendingRequests(
  familyId: string,
): Promise<SpendingRequest[]> {
  const { data } = await api.get<unknown>(
    endpoints.families.spendingRequests(familyId),
  )
  if (
    typeof data === 'object' &&
    data !== null &&
    'spendingRequests' in data &&
    Array.isArray((data as { spendingRequests: unknown }).spendingRequests)
  ) {
    return (data as { spendingRequests: SpendingRequest[] }).spendingRequests
  }
  if (
    typeof data === 'object' &&
    data !== null &&
    'requests' in data &&
    Array.isArray((data as { requests: unknown }).requests)
  ) {
    return (data as { requests: SpendingRequest[] }).requests
  }
  if (Array.isArray(data)) return data as SpendingRequest[]
  return []
}

export async function createSpendingRequest(
  familyId: string,
  body: { amount: number; description: string },
): Promise<SpendingRequest> {
  const { data } = await api.post<{ spendingRequest: SpendingRequest }>(
    endpoints.families.spendingRequests(familyId),
    body,
  )
  if (
    typeof data === 'object' &&
    data !== null &&
    'spendingRequest' in data
  ) {
    return (data as { spendingRequest: SpendingRequest }).spendingRequest
  }
  return data as unknown as SpendingRequest
}

export async function approveSpendingRequest(
  familyId: string,
  requestId: string,
): Promise<SpendingRequest> {
  const { data } = await api.post<{ spendingRequest: SpendingRequest }>(
    endpoints.families.spendingApprove(familyId, requestId),
  )
  if (
    typeof data === 'object' &&
    data !== null &&
    'spendingRequest' in data
  ) {
    return (data as { spendingRequest: SpendingRequest }).spendingRequest
  }
  return data as unknown as SpendingRequest
}

export async function denySpendingRequest(
  familyId: string,
  requestId: string,
): Promise<SpendingRequest> {
  const { data } = await api.post<{ spendingRequest: SpendingRequest }>(
    endpoints.families.spendingDeny(familyId, requestId),
  )
  if (
    typeof data === 'object' &&
    data !== null &&
    'spendingRequest' in data
  ) {
    return (data as { spendingRequest: SpendingRequest }).spendingRequest
  }
  return data as unknown as SpendingRequest
}

export async function submitChildLocation(body: {
  latitude: number
  longitude: number
  city: string
}): Promise<void> {
  await api.post(endpoints.locations.create, body)
}

export async function fetchLocationSharingEnabled(options?: {
  signal?: AbortSignal
}): Promise<boolean> {
  const { data } = await api.get<{ enabled: boolean }>(endpoints.locations.sharing, {
    signal: options?.signal,
  })
  return Boolean(data.enabled)
}

export async function patchLocationSharing(body: {
  enabled: boolean
}): Promise<{ enabled: boolean }> {
  const { data } = await api.patch<{ enabled: boolean }>(
    endpoints.locations.sharing,
    body,
  )
  return data
}

export async function fetchChildLocationsLatest(options?: {
  signal?: AbortSignal
}): Promise<ChildLatestLocation[]> {
  const { data } = await api.get<{ childLocations: ChildLatestLocation[] }>(
    endpoints.locations.childrenLatest,
    { signal: options?.signal },
  )
  return data.childLocations ?? []
}

export async function fetchParentAuditLogs(options?: {
  limit?: number
  signal?: AbortSignal
}): Promise<HouseholdAuditLogEntry[]> {
  const limit = Math.min(Math.max(options?.limit ?? 50, 1), 100)
  const params = new URLSearchParams({ limit: String(limit) })
  const { data } = await api.get<{ logs: HouseholdAuditLogEntry[]; limit: number }>(
    `${endpoints.audit.logs}?${params.toString()}`,
    { signal: options?.signal },
  )
  return data.logs ?? []
}
