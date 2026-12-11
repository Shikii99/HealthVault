import React, { useState } from 'react'
import { Navbar } from './Navbar'
import { Sidebar } from './Sidebar'
import type { NavigationTab } from '../../types'

interface AppShellProps {
  currentTab: NavigationTab
  onNavigate: (tab: NavigationTab) => void
  children: React.ReactNode
}

export const AppShell: React.FC<AppShellProps> = ({
  currentTab,
  onNavigate,
  children,
}) => {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800">
      <Navbar
        currentTab={currentTab}
        onNavigate={onNavigate}
        onToggleSidebar={() => setSidebarOpen((prev) => !prev)}
      />

      <div className="flex flex-1">
        <Sidebar
          currentTab={currentTab}
          onSelectTab={onNavigate}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        <main className="flex-1 flex flex-col p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <div className="flex-1">{children}</div>

          <footer className="mt-12 pt-6 border-t border-slate-200 text-center sm:flex sm:justify-between sm:items-center text-xs text-slate-400">
            <p>HealthVault • College Mini-Project • Health Data Information & Management</p>
            <p className="mt-1 sm:mt-0">Powered by React, TypeScript & Supabase</p>
          </footer>
        </main>
      </div>
    </div>
  )
}
