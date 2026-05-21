import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import type { JSX } from 'react'
import { AlertBanner } from '../components/AlertBanner'
import { AuthRestoringPlaceholder } from '../components/AuthRestoringPlaceholder'
import { useAuth } from '../context/AuthContext'
import { toast } from '../context/ToastContext'
import { getApiErrorMessage } from '../lib/errors'

function safeRedirectPath(from: unknown): string | null {
  if (typeof from !== 'string' || !from.startsWith('/')) return null
  if (from.startsWith('/login') || from.startsWith('/register')) return null
  return from
}

export default function LoginPage(): JSX.Element {
  const { login, session, authReady } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    try {
      const flag = sessionStorage.getItem('familycircle_session_notice')
      if (flag === 'expired') {
        setNotice('Your session expired. Please sign in again.')
      } else if (flag === 'invalid') {
        setNotice('Your saved session was invalid or out of date. Please sign in again.')
      }
      if (flag) sessionStorage.removeItem('familycircle_session_notice')
    } catch {
      /* ignore */
    }
  }, [])

  if (!authReady) {
    return <AuthRestoringPlaceholder />
  }

  if (session) {
    return <Navigate to={session.user.role === 'PARENT' ? '/parent' : '/child'} replace />
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const user = await login(email, password)
      const from = safeRedirectPath((location.state as { from?: string } | null)?.from)
      navigate(from ?? (user.role === 'PARENT' ? '/parent' : '/child'), { replace: true })
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col justify-center px-4">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-100 sm:p-8">
        <h1 className="fc-page-title">Welcome back</h1>
        <p className="mt-2 fc-page-lede">
          Sign in with the email and password for your FamilyCircle account.
        </p>
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-6" noValidate>
          <div className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none ring-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                minLength={1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none ring-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
            </div>
          </div>
          {notice ? (
            <AlertBanner variant="info" title="Signed out">
              {notice}
            </AlertBanner>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            aria-busy={loading}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? (
              <>
                <span className="inline-block size-4 animate-spin rounded-full border-2 border-white/30 border-t-white motion-reduce:animate-none" />
                Signing in…
              </>
            ) : (
              'Sign in'
            )}
          </button>
          <p className="text-center text-sm text-slate-600">
            New parent?{' '}
            <Link className="font-medium text-slate-900 underline-offset-4 hover:underline" to="/register">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
