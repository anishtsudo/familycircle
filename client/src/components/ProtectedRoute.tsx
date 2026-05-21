import type { UserRole } from '../types'
import { Navigate, useLocation } from 'react-router-dom'
import { useLayoutEffect, type ReactNode } from 'react'
import { AuthRestoringPlaceholder } from './AuthRestoringPlaceholder'
import { readAccessTokenClaims } from '../lib/sessionExpiry'
import { useAuth } from '../context/AuthContext'

type Props = {
  children: ReactNode
  allowedRoles?: UserRole[]
}

function defaultDestination(role: UserRole): string {
  return role === 'PARENT' ? '/parent' : '/child'
}

/**
 * Requires a valid JWT session restored from localStorage.
 * Re-validates claims on each render; clears storage via `invalidateSession` when the token is unusable.
 */
export function ProtectedRoute({ children, allowedRoles }: Props) {
  const location = useLocation()
  const { authReady, session, invalidateSession } = useAuth()
  const redirectState = { from: `${location.pathname}${location.search}` }

  const claims =
    session?.token && authReady ? readAccessTokenClaims(session.token) : null
  const userAligned =
    claims !== null &&
    session !== null &&
    session.user.id === claims.sub &&
    session.user.role === claims.role

  useLayoutEffect(() => {
    if (!authReady || !session?.token) return
    if (!claims || !userAligned) {
      invalidateSession(!claims ? 'expired' : 'invalid')
    }
  }, [authReady, session?.token, claims, userAligned, invalidateSession])

  if (!authReady) {
    return <AuthRestoringPlaceholder />
  }

  if (!session?.token) {
    return <Navigate to="/login" replace state={redirectState} />
  }

  if (!claims || !userAligned) {
    return <Navigate to="/login" replace state={redirectState} />
  }

  const role = claims.role

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={defaultDestination(role)} replace />
  }

  return <>{children}</>
}
