import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { AuthProvider, useAuth } from './context/AuthContext'
import AppShell from './components/layout/AppShell'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import DestinationsPage from './pages/DestinationsPage'
import PlannerPage from './pages/PlannerPage'
import TrackerPage from './pages/TrackerPage'
import AlertsPage from './pages/AlertsPage'
import WalletPage from './pages/WalletPage'
import AdminDashboard from './pages/AdminDashboard'
import ProfilePage from './pages/ProfilePage'
import LandingPage from './pages/LandingPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 1000 * 60 * 2, retry: 1 } },
})

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return (
    <div style={{ height: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ color: '#16a34a', fontFamily: 'DM Sans, sans-serif' }}>Loading...</div>
    </div>
  )
  return isAuthenticated ? children : <Navigate to="/landing" replace />
}

function PublicRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return null
  return isAuthenticated ? <Navigate to="/app/destinations" replace /> : children
}

function LandingRoute() {
  // If user is already logged in and visits /landing, send them to the app
  const { isAuthenticated, loading } = useAuth()
  if (loading) return null
  return isAuthenticated
    ? <Navigate to="/app/destinations" replace />
    : <LandingPage />
}

function RootRedirect() {
  const { isAuthenticated, loading } = useAuth()
  if (loading) return null
  return isAuthenticated
    ? <Navigate to="/app/destinations" replace />
    : <Navigate to="/landing" replace />
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Root redirect */}
            <Route path="/" element={<RootRedirect />} />

            {/* Landing page — redirects logged in users to app */}
            <Route path="/landing" element={<LandingRoute />} />

            {/* Auth pages — redirects logged in users to app */}
            <Route path="/login"    element={<PublicRoute><LoginPage /></PublicRoute>} />
            <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
            <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />

            {/* Protected app pages */}
            <Route path="/app" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
              <Route index element={<Navigate to="/app/destinations" replace />} />
              <Route path="destinations"       element={<DestinationsPage />} />
              <Route path="destinations/:id"   element={<DestinationsPage />} />
              <Route path="planner"            element={<PlannerPage />} />
              <Route path="planner/:id"        element={<PlannerPage />} />
              <Route path="tracker"            element={<TrackerPage />} />
              <Route path="tracker/goals/:id"  element={<TrackerPage />} />
              <Route path="wallet" element={<ProtectedRoute><WalletPage /></ProtectedRoute>} />
            <Route path="admin" element={<ProtectedRoute><AdminDashboard /></ProtectedRoute>} />
            <Route path="alerts"             element={<AlertsPage />} />
              <Route path="profile"            element={<ProfilePage />} />
            </Route>

            {/* Catch all */}
            <Route path="*" element={<Navigate to="/landing" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </QueryClientProvider>
  )
}

