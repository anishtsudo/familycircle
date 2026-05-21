import { isAxiosError } from 'axios'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import type { AuthSession } from '../types'
import type { PublicUser } from '../types'
import { api } from '../lib/api'
import { endpoints } from '../lib/api'
import {
  ACTIVE_FAMILY_STORAGE_KEY,
  SESSION_STORAGE_KEY,
  clearSession,
  getActiveFamilyId,
  loadSession,
  persistSession,
  purgeInvalidSessionFromStorage,
  setActiveFamilyId as persistActiveFamilyId,
} from '../lib/storage'

export type AuthContextValue = {
  /** False until sync purge runs and optional `GET /api/auth/me` completes (or is skipped). */
  authReady: boolean
  session: AuthSession | null
  activeFamilyId: string | null
  setActiveFamilyId: (id: string | null) => void
  login: (email: string, password: string) => Promise<PublicUser>
  register: (input: {
    email: string
    password: string
    displayName: string
  }) => Promise<PublicUser>
  logout: () => void
  /** Clears stored session and optional UX hint for login screen. */
  invalidateSession: (reason?: 'expired' | 'invalid') => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

function subscribe(listener: () => void) {
  window.addEventListener('storage', listener)
  window.addEventListener('familycircle-auth', listener)
  return () => {
    window.removeEventListener('storage', listener)
    window.removeEventListener('familycircle-auth', listener)
  }
}

function snapshotFromStorage(): string {
  const sessionRaw = localStorage.getItem(SESSION_STORAGE_KEY) ?? ''
  const familyRaw = localStorage.getItem(ACTIVE_FAMILY_STORAGE_KEY) ?? ''
  return `${sessionRaw}|${familyRaw}`
}

function notifyAuthListeners() {
  window.dispatchEvent(new Event('familycircle-auth'))
}

function setSessionNotice(reason: 'expired' | 'invalid') {
  try {
    sessionStorage.setItem('familycircle_session_notice', reason)
  } catch {
    /* ignore quota */
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false)

  useLayoutEffect(() => {
    if (purgeInvalidSessionFromStorage()) {
      setSessionNotice('expired')
      notifyAuthListeners()
    }
  }, [])

  /** Re-check JWT when the user returns to the tab (handles expiry while idle). */
  useEffect(() => {
    function revalidate() {
      if (document.visibilityState !== 'visible') return
      if (purgeInvalidSessionFromStorage()) {
        setSessionNotice('expired')
        notifyAuthListeners()
      }
    }
    document.addEventListener('visibilitychange', revalidate)
    window.addEventListener('focus', revalidate)
    return () => {
      document.removeEventListener('visibilitychange', revalidate)
      window.removeEventListener('focus', revalidate)
    }
  }, [])

  const storageFingerprint = useSyncExternalStore(subscribe, snapshotFromStorage)

  /**
   * After synchronous local validation, optionally confirms the JWT with `GET /api/auth/me`
   * (signature + user still exists). Network/5xx failures keep the client session so the app
   * works offline; HTTP 401 clears storage.
   */
  useEffect(() => {
    let cancelled = false
    const ac = new AbortController()

    async function bootstrap() {
      try {
        const stored = loadSession()
        if (!stored?.token) return

        const { data } = await api.get<{ user: PublicUser }>(endpoints.auth.me, {
          signal: ac.signal,
        })
        if (cancelled) return

        const nextUser = data.user
        if (JSON.stringify(nextUser) !== JSON.stringify(stored.user)) {
          persistSession({ token: stored.token, user: nextUser })
          notifyAuthListeners()
        }
      } catch (err) {
        if (cancelled) return
        if (isAxiosError(err) && err.code === 'ERR_CANCELED') return
        if (isAxiosError(err) && err.response?.status === 401) {
          clearSession()
          setSessionNotice('invalid')
          notifyAuthListeners()
          return
        }
        // Offline or server error: trust client-side expiry + claims from `loadSession`.
      } finally {
        if (!cancelled) setAuthReady(true)
      }
    }

    void bootstrap()
    return () => {
      cancelled = true
      ac.abort()
    }
  }, [])

  const session = useMemo(() => loadSession(), [storageFingerprint])

  const activeFamilyId = useMemo(() => getActiveFamilyId(), [storageFingerprint])

  const invalidateSession = useCallback((reason?: 'expired' | 'invalid') => {
    clearSession()
    if (reason === 'expired') setSessionNotice('expired')
    if (reason === 'invalid') setSessionNotice('invalid')
    notifyAuthListeners()
  }, [])

  const setActiveFamilyId = useCallback((id: string | null) => {
    persistActiveFamilyId(id)
    notifyAuthListeners()
  }, [])

  const logout = useCallback(() => {
    clearSession()
    notifyAuthListeners()
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<{ token: string; user: PublicUser }>(
      endpoints.auth.login,
      { email, password },
    )
    persistSession(data)
    notifyAuthListeners()
    return data.user
  }, [])

  const register = useCallback(
    async (input: { email: string; password: string; displayName: string }) => {
      const { data } = await api.post<{ token: string; user: PublicUser }>(
        endpoints.auth.register,
        input,
      )
      persistSession(data)
      notifyAuthListeners()
      return data.user
    },
    [],
  )

  const value = useMemo(
    (): AuthContextValue => ({
      authReady,
      session,
      activeFamilyId,
      setActiveFamilyId,
      login,
      register,
      logout,
      invalidateSession,
    }),
    [
      authReady,
      session,
      activeFamilyId,
      setActiveFamilyId,
      login,
      register,
      logout,
      invalidateSession,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return ctx
}
