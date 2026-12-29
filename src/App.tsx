// Nexus © 2026 balasriram807-afk. All rights reserved. https://github.com/balasriram807-afk/nexus
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Loader2, AlertTriangle } from 'lucide-react'
import { ThemeProvider } from '@/contexts/ThemeContext'
import { ToastProvider } from '@/contexts/ToastContext'
import { AuthProvider, useAuth } from '@/contexts/AuthContext'
import { WorkspaceProvider } from '@/contexts/WorkspaceContext'
import { AppLayout } from '@/layouts/AppLayout'
import { LandingPage } from '@/pages/LandingPage'
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from '@/pages/InfoPages'
import { LoginPage } from '@/pages/auth/LoginPage'
import { RegisterPage } from '@/pages/auth/RegisterPage'
import { ForgotPasswordPage, ResetPasswordPage } from '@/pages/auth/PasswordPages'
import { AcceptInvitePage } from '@/pages/auth/AcceptInvitePage'
import { OnboardingPage } from '@/pages/onboarding/OnboardingPage'
import { DashboardPage } from '@/pages/app/DashboardPage'
import { ProjectsPage } from '@/pages/app/ProjectsPage'
import { ProjectDetailPage } from '@/pages/app/ProjectDetailPage'
import { MyTasksPage } from '@/pages/app/MyTasksPage'
import { TeamsPage } from '@/pages/app/TeamsPage'
import { NexusPulsePage } from '@/pages/app/NexusPulsePage'
import { CalendarPage } from '@/pages/app/CalendarPage'
import { DocumentsPage } from '@/pages/app/DocumentsPage'
import { SettingsPage } from '@/pages/app/SettingsPage'
import { HelpPage } from '@/pages/app/HelpPage'
import { Button } from '@/components/ui/Button'
import { SupabaseSetupBanner } from '@/components/ui/Feedback'
import { OwnershipBadge } from '@/components/ui/OwnershipBadge'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
})

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Nexus runtime error:', error, info)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-nx-bg p-6 text-center text-nx-text">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-500/30 bg-rose-500/12 text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold">Something went wrong</h1>
          <p className="mt-2 max-w-md text-sm text-nx-muted">
            {this.state.message || 'An unexpected application error occurred.'}
          </p>
          <Button className="mt-5" onClick={() => window.location.reload()}>
            Reload Nexus
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading, isConfigured } = useAuth()
  const location = useLocation()

  if (!isConfigured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-nx-bg p-6">
        <div className="w-full max-w-lg space-y-5">
          <SupabaseSetupBanner />
          <div className="flex justify-center">
            <a href="/login">
              <Button variant="secondary">Back to Sign In</Button>
            </a>
          </div>
        </div>
      </div>
    )
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-nx-bg text-nx-muted">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-violet-400" />
        <span className="text-sm">Loading Nexus...</span>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />
  }

  return <>{children}</>
}

export function App() {
  return (
    <>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider>
            <ToastProvider>
              <AuthProvider>
                <WorkspaceProvider>
                  <BrowserRouter>
                    <Routes>
                      {/* Public Routes */}
                      <Route path="/" element={<LandingPage />} />
                      <Route path="/about" element={<AboutPage />} />
                      <Route path="/contact" element={<ContactPage />} />
                      <Route path="/privacy" element={<PrivacyPage />} />
                      <Route path="/terms" element={<TermsPage />} />

                      {/* Auth Routes */}
                      <Route path="/login" element={<LoginPage />} />
                      <Route path="/register" element={<RegisterPage />} />
                      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                      <Route path="/reset-password" element={<ResetPasswordPage />} />
                      <Route path="/invite/:token" element={<AcceptInvitePage />} />

                      {/* Onboarding */}
                      <Route
                        path="/onboarding"
                        element={
                          <ProtectedRoute>
                            <OnboardingPage />
                          </ProtectedRoute>
                        }
                      />

                      {/* Protected Application Routes */}
                      <Route
                        path="/app"
                        element={
                          <ProtectedRoute>
                            <AppLayout />
                          </ProtectedRoute>
                        }
                      >
                        <Route index element={<DashboardPage />} />
                        <Route path="projects" element={<ProjectsPage />} />
                        <Route path="projects/:projectId" element={<ProjectDetailPage />} />
                        <Route path="my-tasks" element={<MyTasksPage />} />
                        <Route path="teams" element={<TeamsPage />} />
                        <Route path="pulse" element={<NexusPulsePage />} />
                        <Route path="calendar" element={<CalendarPage />} />
                        <Route path="documents" element={<DocumentsPage />} />
                        <Route path="favorites" element={<ProjectsPage favoritesOnly />} />
                        <Route path="settings" element={<SettingsPage />} />
                        <Route path="help" element={<HelpPage />} />
                      </Route>

                      <Route path="*" element={<Navigate to="/" replace />} />
                    </Routes>
                  </BrowserRouter>
                </WorkspaceProvider>
              </AuthProvider>
            </ToastProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </ErrorBoundary>
      <OwnershipBadge />
    </>
  )
}

export default App
