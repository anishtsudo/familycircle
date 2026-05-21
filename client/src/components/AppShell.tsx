import { useCallback, useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { LogoutConfirmModal } from './LogoutConfirmModal'

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ease-out min-h-11 min-w-[44px] flex items-center justify-center shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 ${
    isActive
      ? 'bg-slate-900 text-white shadow-sm ring-1 ring-slate-900/15'
      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 active:bg-slate-100'
  }`

export function AppShell() {
  const { session, logout, authReady } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [logoutModalOpen, setLogoutModalOpen] = useState(false)

  const closeLogoutModal = useCallback(() => setLogoutModalOpen(false), [])

  useEffect(() => {
    setMobileOpen(false)
    setLogoutModalOpen(false)
  }, [location.pathname])

  const confirmLogout = useCallback(() => {
    logout()
    setLogoutModalOpen(false)
    navigate('/login')
  }, [logout, navigate])

  /** While auth is restoring, avoid showing role/dashboard chrome (prevents header flash). */
  const showSessionChrome = Boolean(authReady && session)

  const parentLinks: { to: string; label: string; end?: boolean }[] = [
    { to: '/parent', label: 'Home', end: true },
    { to: '/parent/family', label: 'Family' },
    { to: '/parent/activity', label: 'Activity' },
    { to: '/spending-requests', label: 'Approvals' },
  ]

  const childLinks: { to: string; label: string; end?: boolean }[] = [
    { to: '/child', label: 'Home', end: true },
    { to: '/spending-requests', label: 'Spending' },
  ]

  const links = session?.user.role === 'PARENT' ? parentLinks : childLinks

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-40 border-b border-slate-200/90 bg-white/95 shadow-sm shadow-slate-100 backdrop-blur-md transition-shadow duration-150 ease-out">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:py-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <Link
                to="/"
                className="truncate text-lg font-semibold tracking-tight text-slate-900 hover:text-slate-700"
              >
                FamilyCircle
              </Link>
              {showSessionChrome && session ? (
                <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-slate-700 sm:inline">
                  {session.user.role === 'PARENT' ? 'Parent' : 'Child'}
                </span>
              ) : !authReady ? (
                <span className="hidden text-xs font-medium text-slate-500 sm:inline">
                  Restoring session…
                </span>
              ) : null}
            </div>
            {showSessionChrome ? (
              <button
                type="button"
                className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-300 bg-white text-slate-800 shadow-sm transition-colors duration-150 ease-out hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:hidden"
                aria-expanded={mobileOpen}
                aria-controls="fc-mobile-nav"
                onClick={() => setMobileOpen((o) => !o)}
              >
                <span className="sr-only">{mobileOpen ? 'Close menu' : 'Open menu'}</span>
                <span className="flex flex-col gap-1.5" aria-hidden>
                  <span
                    className={`block h-0.5 w-5 rounded bg-slate-800 transition-transform duration-150 ease-out ${mobileOpen ? 'translate-y-2 rotate-45' : ''}`}
                  />
                  <span
                    className={`block h-0.5 w-5 rounded bg-slate-800 transition-opacity duration-150 ease-out ${mobileOpen ? 'opacity-0' : ''}`}
                  />
                  <span
                    className={`block h-0.5 w-5 rounded bg-slate-800 transition-transform duration-150 ease-out ${mobileOpen ? '-translate-y-2 -rotate-45' : ''}`}
                  />
                </span>
              </button>
            ) : null}
          </div>

          {showSessionChrome ? (
            <nav
              id="fc-mobile-nav"
              className={`flex-col gap-1 sm:flex sm:flex-1 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-2 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none ${
                mobileOpen
                  ? 'flex rounded-xl border border-slate-200/90 bg-slate-50/90 p-2 shadow-inner shadow-slate-100'
                  : 'hidden'
              }`}
              aria-label="Main"
            >
              {session?.user.role === 'CHILD' ? (
                <span className="px-1 py-1 text-xs font-semibold uppercase tracking-wide text-slate-500 sm:hidden">
                  Child account
                </span>
              ) : null}
              {links.map(({ to, label, end }) => (
                <NavLink key={to} to={to} className={navLinkClass} end={!!end}>
                  {label}
                </NavLink>
              ))}
              <button
                type="button"
                onClick={() => setLogoutModalOpen(true)}
                className="mt-1 w-full min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-800 transition-colors duration-150 ease-out hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 sm:mt-0 sm:ml-1 sm:w-auto"
              >
                Log out
              </button>
            </nav>
          ) : (
            <nav aria-label="Account" className="flex flex-wrap justify-end gap-2 sm:gap-4">
              <NavLink to="/login" className={navLinkClass}>
                Sign in
              </NavLink>
              <NavLink to="/register" className={navLinkClass}>
                Register
              </NavLink>
            </nav>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Outlet />
      </main>

      <LogoutConfirmModal
        open={logoutModalOpen}
        onCancel={closeLogoutModal}
        onConfirm={confirmLogout}
      />

      <footer className="mt-auto border-t border-slate-200/80 bg-white/80 px-4 py-6 sm:px-6">
        <div className="mx-auto max-w-5xl text-center text-xs leading-snug text-slate-600 sm:text-left">
          <p>
            Session is saved in this browser (
            <span className="font-mono text-[0.7rem] text-slate-600">familycircle_session</span>
            ) so you stay signed in after refresh until you log out or the token expires.
          </p>
          <p className="mt-1 hidden sm:block">
            Active household id:{' '}
            <span className="font-mono text-[0.7rem] text-slate-600">familycircle_activeFamilyId</span>
          </p>
        </div>
      </footer>
    </div>
  )
}
