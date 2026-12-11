import React from 'react'
import { ShieldHeartIcon, MenuIcon, LockIcon, LogoutIcon, ProfileIcon } from '../common/Icons'
import { isSupabaseConfigured } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import type { NavigationTab } from '../../types'

interface NavbarProps {
  onToggleSidebar: () => void
  currentTab: NavigationTab
  onNavigate: (tab: NavigationTab) => void
}

export const Navbar: React.FC<NavbarProps> = ({
  onToggleSidebar,
  onNavigate,
}) => {
  const { user, signOut } = useAuth()

  const handleLogout = async () => {
    try {
      await signOut()
      onNavigate('login')
    } catch (err) {
      console.error('Logout error:', err)
    }
  }

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between h-16 px-4 sm:px-6 bg-white border-b border-slate-200/80 shadow-xs">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleSidebar}
          aria-label="Toggle navigation menu"
          className="p-2 text-slate-600 rounded-lg lg:hidden hover:bg-slate-100 transition cursor-pointer"
        >
          <MenuIcon className="w-5 h-5" />
        </button>

        <div
          onClick={() => onNavigate(user ? 'dashboard' : 'login')}
          className="flex items-center gap-2.5 cursor-pointer group select-none"
        >
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-gradient-to-tr from-teal-600 to-emerald-500 text-white shadow-xs group-hover:scale-105 transition-transform">
            <ShieldHeartIcon className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-slate-900">HealthVault</span>
              <span className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-700 bg-teal-50 rounded border border-teal-200">
                Mini Project
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block">Personal Health Data Management</p>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Supabase Status Pill */}
        <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-full border bg-slate-50 text-slate-600 border-slate-200">
          <span
            className={`w-2 h-2 rounded-full ${
              isSupabaseConfigured ? 'bg-emerald-500 animate-pulse' : 'bg-amber-400'
            }`}
          />
          <span>Supabase: {isSupabaseConfigured ? 'Connected' : 'Client Ready (Keys Pending)'}</span>
        </div>

        {/* Auth Section */}
        <div className="flex items-center gap-2 border-l border-slate-200 pl-3">
          {user ? (
            <div className="flex items-center gap-2">
              <div
                onClick={() => onNavigate('profile')}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100/80 rounded-lg border border-slate-200/80 cursor-pointer hover:bg-slate-200/60 transition"
                title={user.email}
              >
                <ProfileIcon className="w-3.5 h-3.5 text-teal-600" />
                <span className="max-w-[140px] truncate">
                  {user.user_metadata?.full_name || user.email}
                </span>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-50 hover:bg-rose-100/80 border border-rose-200/80 rounded-lg transition cursor-pointer"
              >
                <LogoutIcon className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-teal-600 rounded-lg hover:bg-slate-50 transition cursor-pointer"
              >
                <LockIcon className="w-3.5 h-3.5" />
                <span>Login</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('register')}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition shadow-xs cursor-pointer"
              >
                <span>Register</span>
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
