export * from './health'

export type NavigationTab =
  | 'dashboard'
  | 'profile'
  | 'records'
  | 'appointments'
  | 'documents'
  | 'login'
  | 'register'

export interface NavItemConfig {
  id: NavigationTab
  label: string
  description: string
  section: 'main' | 'auth'
}
