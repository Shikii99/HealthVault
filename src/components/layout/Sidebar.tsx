import React from 'react'
import type { NavigationTab } from '../../types'
import {
  DashboardIcon,
  ProfileIcon,
  RecordsIcon,
  AppointmentsIcon,
  DocumentsIcon,
  LoginIcon,
  RegisterIcon,
  CloseIcon,
  DatabaseIcon,
  LogoutIcon,
} from '../common/Icons'
import { useAuth } from '../../context/AuthContext'

interface SidebarProps {
  currentTab: NavigationTab
  onSelectTab: (tab: NavigationTab) => void
  isOpen: boolean
  onClose: () => void
}

interface NavItemConfig {
  id: NavigationTab
  label: string
  icon: React.ReactNode
  badge?: string
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentTab,
  onSelectTab,
  isOpen,
  onClose,
}) => {
  const { user, signOut } = useAuth()

  const mainNavItems: NavItemConfig[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
    { id: 'profile', label: 'Health Profile', icon: <ProfileIcon /> },
    { id: 'records', label: 'Medical Records', icon: <RecordsIcon /> },
    { id: 'appointments', label: 'Appointments', icon: <AppointmentsIcon /> },
    { id: 'documents', label: 'Medical Documents', icon: <DocumentsIcon /> },
  ]

  const authNavItems: NavItemConfig[] = [
    { id: 'login', label: 'Login', icon: <LoginIcon /> },
    { id: 'register', label: 'Register', icon: <RegisterIcon /> },
  ]

  const handleTabClick = (tab: NavigationTab) => {
    onSelectTab(tab)
    onClose()
  }

  const handleLogout = async () => {
    try {
      await signOut()
      onSelectTab('login')
      onClose()
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-xs lg:hidden transition-opacity"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 flex flex-col w-64 bg-white border-r border-slate-200/80 transition-transform duration-200 ease-in-out lg:translate-x-0 lg:static lg:z-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Sidebar Header (Mobile close button) */}
        <div className="flex items-center justify-between h-16 px-5 border-b border-slate-100 lg:hidden">
          <span className="text-sm font-bold text-slate-800">Navigation Menu</span>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 rounded-lg hover:bg-slate-100"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list */}
        <div className="flex-1 px-3 py-5 overflow-y-auto space-y-6">
          <div>
            <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
              Health Management
            </p>
            <nav className="space-y-1">
              {mainNavItems.map((item) => {
                const isActive = currentTab === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleTabClick(item.id)}
                    className={`flex items-center justify-between w-full px-3 py-2.5 text-xs sm:text-sm font-medium rounded-xl transition cursor-pointer ${
                      isActive
                        ? 'bg-teal-50 text-teal-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span className={isActive ? 'text-teal-600' : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 bg-teal-100 rounded">
                        {item.badge}
                      </span>
                    )}
                  </button>
                )
              })}
            </nav>
          </div>

          {!user && (
            <div>
              <p className="px-3 mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
                Authentication
              </p>
              <nav className="space-y-1">
                {authNavItems.map((item) => {
                  const isActive = currentTab === item.id
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleTabClick(item.id)}
                      className={`flex items-center gap-3 w-full px-3 py-2.5 text-xs sm:text-sm font-medium rounded-xl transition cursor-pointer ${
                        isActive
                          ? 'bg-teal-50 text-teal-800 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
                      }`}
                    >
                      <span className={isActive ? 'text-teal-600' : 'text-slate-400'}>
                        {item.icon}
                      </span>
                      <span>{item.label}</span>
                    </button>
                  )
                })}
              </nav>
            </div>
          )}
        </div>

        {/* Authenticated user profile banner & Logout button */}
        {user && (
          <div className="p-3 mx-3 mb-3 rounded-xl bg-slate-50 border border-slate-200/90">
            <div className="flex items-center gap-2.5 mb-2">
              <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-teal-600 text-white font-bold text-xs uppercase">
                {(user.user_metadata?.full_name || user.email || 'U')[0]}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold text-slate-800 truncate">
                  {user.user_metadata?.full_name || 'Patient'}
                </p>
                <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full flex items-center justify-center gap-2 py-2 px-3 text-xs font-semibold text-rose-700 bg-white hover:bg-rose-50 border border-slate-200 hover:border-rose-200 rounded-lg transition shadow-2xs cursor-pointer"
            >
              <LogoutIcon className="w-4 h-4 text-rose-600" />
              <span>Sign Out</span>
            </button>
          </div>
        )}

        {/* Sidebar Footer info */}
        <div className="p-3 mx-3 mb-3 rounded-xl bg-slate-50/60 border border-slate-200/60">
          <div className="flex items-center gap-1.5 text-slate-600">
            <DatabaseIcon className="w-3.5 h-3.5 text-teal-600" />
            <span className="text-[11px] font-semibold">Tech Architecture</span>
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400 leading-snug">
            Vite • React 19 • TypeScript • Tailwind • Supabase
          </p>
        </div>
      </aside>
    </>
  )
}
