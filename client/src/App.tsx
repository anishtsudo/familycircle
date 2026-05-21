import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthRestoringPlaceholder } from './components/AuthRestoringPlaceholder'
import ChildDashboard from './pages/ChildDashboard'
import LoginPage from './pages/Login'
import ParentDashboard from './pages/ParentDashboard'
import FamilyDashboard from './pages/FamilyDashboard'
import ParentActivityPage from './pages/ParentActivityPage'
import RegisterPage from './pages/Register'
import SpendingRequestsPage from './pages/SpendingRequests'
import { useAuth } from './context/AuthContext'

function HomeRedirect() {
  const { authReady, session } = useAuth()
  const location = useLocation()
  const redirectState = { from: `${location.pathname}${location.search}` }

  if (!authReady) {
    return <AuthRestoringPlaceholder />
  }
  if (!session) {
    return <Navigate to="/login" replace state={redirectState} />
  }
  return <Navigate to={session.user.role === 'PARENT' ? '/parent' : '/child'} replace />
}

export default function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="/" element={<HomeRedirect />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />

        <Route
          path="/parent"
          element={
            <ProtectedRoute allowedRoles={['PARENT']}>
              <ParentDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/parent/family"
          element={
            <ProtectedRoute allowedRoles={['PARENT']}>
              <FamilyDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/parent/activity"
          element={
            <ProtectedRoute allowedRoles={['PARENT']}>
              <ParentActivityPage />
            </ProtectedRoute>
          }
        />

        <Route
          path="/child"
          element={
            <ProtectedRoute allowedRoles={['CHILD']}>
              <ChildDashboard />
            </ProtectedRoute>
          }
        />

        <Route
          path="/spending-requests"
          element={
            <ProtectedRoute allowedRoles={['PARENT', 'CHILD']}>
              <SpendingRequestsPage />
            </ProtectedRoute>
          }
        />
      </Route>
    </Routes>
  )
}
