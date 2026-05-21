import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import type { JSX } from 'react'
import { useAuth } from '../context/AuthContext'
import { AuthRestoringPlaceholder } from '../components/AuthRestoringPlaceholder'
import { toast } from '../context/ToastContext'
import { getApiErrorMessage } from '../lib/errors'

export default function RegisterPage(): JSX.Element {
  const { register, session, authReady } = useAuth()
  const navigate = useNavigate()
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)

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
      await register({ displayName: displayName.trim(), email, password })
      toast.success('Welcome! Your parent account is ready.')
      navigate('/parent', { replace: true })
    } catch (err: unknown) {
      toast.error(getApiErrorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const passwordOk = password.length >= 8
  const disableSubmit =
    loading || !passwordOk || email.length === 0 || displayName.trim().length === 0

  return (
    <div className="flex min-h-[calc(100vh-8rem)] flex-col justify-center px-4">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-100 sm:p-8">
        <h1 className="fc-page-title">Create parent account</h1>
        <p className="mt-2 fc-page-lede">
          Public signup creates parent accounts only. Child accounts are created by a logged-in parent
          from the parent dashboard once a family exists.
        </p>
        <form onSubmit={(e) => void handleSubmit(e)} className="mt-8 space-y-6" noValidate>
          <div className="space-y-5">
            <div>
              <label htmlFor="displayName" className="block text-sm font-medium text-slate-700">
                Display name
              </label>
              <input
                id="displayName"
                name="displayName"
                type="text"
                autoComplete="name"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none ring-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
            </div>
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
                autoComplete="new-password"
                required
                minLength={8}
                aria-invalid={password.length > 0 && !passwordOk}
                aria-describedby="password-hint"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 shadow-sm outline-none ring-slate-300 focus:border-slate-500 focus:ring-2 focus:ring-slate-200"
              />
              <p id="password-hint" className="mt-1 text-xs text-slate-500">
                Minimum 8 characters (matches `/api/auth/register` validation).
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={disableSubmit}
            className="flex min-h-11 w-full items-center justify-center rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? 'Creating…' : 'Register'}
          </button>
          <p className="text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link className="font-medium text-slate-900 underline-offset-4 hover:underline" to="/login">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  )
}
