import { useState, useEffect } from 'react'
import type { NavigationTab } from './types'
import { AuthProvider, useAuth } from './context/AuthContext'
import { AppShell } from './components/layout/AppShell'
import { DashboardPage } from './pages/DashboardPage'
import { HealthProfilePage } from './pages/HealthProfilePage'
import { MedicalRecordsPage } from './pages/MedicalRecordsPage'
import { AppointmentsPage } from './pages/AppointmentsPage'
import { MedicalDocumentsPage } from './pages/MedicalDocumentsPage'
import { LoginPage } from './pages/Auth/LoginPage'
import { RegisterPage } from './pages/Auth/RegisterPage'
import { ShieldHeartIcon } from './components/common/Icons'

const protectedTabs: NavigationTab[] = [
  'dashboard',
  'profile',
  'records',
  'appointments',
  'documents',
]

function MainAppContent() {
  const { user, loading } = useAuth()
  const [currentTab, setCurrentTab] = useState<NavigationTab>('login')

  // Synchronize navigation with authentication state
  useEffect(() => {
    if (!loading) {
      if (!user) {
        // Unauthenticated users are redirected to login if attempting to access protected pages
        if (protectedTabs.includes(currentTab)) {
          setCurrentTab('login')
        }
      } else {
        // Authenticated users are redirected to dashboard if on login or register
        if (currentTab === 'login' || currentTab === 'register') {
          setCurrentTab('dashboard')
        }
      }
    }
  }, [user, loading, currentTab])

  // Initial load check: if user session exists once loading completes, start on dashboard
  useEffect(() => {
    if (!loading && user && currentTab === 'login') {
      setCurrentTab('dashboard')
    }
  }, [loading, user])

  // Loading screen while Supabase session is verified across page refreshes
  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 text-slate-700">
        <div className="flex items-center justify-center w-12 h-12 rounded-2xl bg-teal-50 text-teal-600 mb-3 animate-pulse ring-8 ring-teal-50/50">
          <ShieldHeartIcon className="w-6 h-6" />
        </div>
        <div className="flex items-center gap-2">
          <svg className="animate-spin h-4 w-4 text-teal-600" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
          </svg>
          <span className="text-xs font-semibold text-slate-700">HealthVault</span>
        </div>
        <p className="text-[11px] text-slate-400 mt-1">Verifying secure Supabase session...</p>
      </div>
    )
  }

  const renderActivePage = () => {
    // Protected route guard: if user is not authenticated, render Login or Register
    if (!user) {
      if (currentTab === 'register') {
        return <RegisterPage onNavigate={setCurrentTab} />
      }
      return <LoginPage onNavigate={setCurrentTab} />
    }

    // Authenticated views
    switch (currentTab) {
      case 'dashboard':
        return <DashboardPage onNavigate={setCurrentTab} />
      case 'profile':
        return <HealthProfilePage />
      case 'records':
        return <MedicalRecordsPage />
      case 'appointments':
        return <AppointmentsPage />
      case 'documents':
        return <MedicalDocumentsPage />
      default:
        return <DashboardPage onNavigate={setCurrentTab} />
    }
  }

  return (
    <AppShell currentTab={currentTab} onNavigate={setCurrentTab}>
      {renderActivePage()}
    </AppShell>
  )
}

export function App() {
  return (
    <AuthProvider>
      <MainAppContent />
    </AuthProvider>
  )
}

export default App
