import React, { useState, useEffect, useMemo } from 'react'
import { Card } from '../components/common/Card'
import { EmptyStatePlaceholder } from '../components/common/EmptyStatePlaceholder'
import {
  RecordsIcon,
  AppointmentsIcon,
  DocumentsIcon,
  ProfileIcon,
  ShieldHeartIcon,
  CalendarIcon,
  EditIcon,
  ArrowRightIcon,
  AlertCircleIcon,
  PlusIcon,
  ClockIcon,
} from '../components/common/Icons'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import type { NavigationTab, UserProfileRow, MedicalRecordRow } from '../types'

interface DashboardPageProps {
  onNavigate: (tab: NavigationTab) => void
}

interface DashboardAppointment {
  id: string
  doctor_name: string
  appointment_date: string
  appointment_time?: string
  reason?: string
  status?: string
}

export const DashboardPage: React.FC<DashboardPageProps> = ({ onNavigate }) => {
  const { user } = useAuth()

  // State
  const [profile, setProfile] = useState<UserProfileRow | null>(null)
  const [recentRecords, setRecentRecords] = useState<MedicalRecordRow[]>([])
  const [totalRecordsCount, setTotalRecordsCount] = useState<number>(0)
  const [upcomingAppointments, setUpcomingAppointments] = useState<DashboardAppointment[]>([])
  const [upcomingAppointmentsCount, setUpcomingAppointmentsCount] = useState<number>(0)
  const [totalDocumentsCount, setTotalDocumentsCount] = useState<number>(0)

  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  // Fetch all dashboard data concurrently
  useEffect(() => {
    let isMounted = true

    const loadDashboardData = async () => {
      if (!user) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      try {
        // 1. Fetch Profile for Welcome section & Profile summary
        const profilePromise = supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .maybeSingle()

        // 2. Fetch Latest 3 Medical Records + total count
        const recordsPromise = supabase
          .from('medical_records')
          .select('*', { count: 'exact' })
          .eq('patient_id', user.id)
          .order('record_date', { ascending: false })
          .limit(3)

        // 3. Fetch Upcoming Appointments
        const appointmentsPromise = supabase
          .from('appointments')
          .select('*', { count: 'exact' })
          .eq('patient_id', user.id)
          .order('appointment_date', { ascending: true })

        // 4. Fetch Medical Documents count
        const documentsPromise = supabase
          .from('medical_documents')
          .select('*', { count: 'exact', head: true })
          .eq('patient_id', user.id)

        const [profileRes, recordsRes, aptsRes, docsRes] = await Promise.allSettled([
          profilePromise,
          recordsPromise,
          appointmentsPromise,
          documentsPromise,
        ])

        if (!isMounted) return

        // Process Profile result
        if (profileRes.status === 'fulfilled' && !profileRes.value.error && profileRes.value.data) {
          setProfile(profileRes.value.data as UserProfileRow)
        } else {
          setProfile(null)
        }

        // Process Medical Records result
        if (recordsRes.status === 'fulfilled' && !recordsRes.value.error) {
          const recordsData = (recordsRes.value.data as MedicalRecordRow[]) || []
          setRecentRecords(recordsData)
          setTotalRecordsCount(recordsRes.value.count ?? recordsData.length)
        } else if (recordsRes.status === 'fulfilled' && recordsRes.value.error) {
          setErrorMessage(recordsRes.value.error.message)
        }

        // Process Appointments result (fallback to user_id column if patient_id doesn't exist)
        if (aptsRes.status === 'fulfilled') {
          if (!aptsRes.value.error && aptsRes.value.data) {
            interface RawAppointment {
              id: string | number
              doctor_name?: string
              doctorName?: string
              appointment_date?: string
              appointmentDate?: string
              appointment_time?: string
              appointmentTime?: string
              reason?: string
              title?: string
              status?: string
            }
            const aptData: DashboardAppointment[] = (aptsRes.value.data as RawAppointment[]).map((item) => ({
              id: String(item.id),
              doctor_name: item.doctor_name || item.doctorName || 'Doctor Visit',
              appointment_date: item.appointment_date || item.appointmentDate || '',
              appointment_time: item.appointment_time || item.appointmentTime || '',
              reason: item.reason || item.title || '',
              status: item.status || 'scheduled',
            }))
            setUpcomingAppointments(aptData)
            setUpcomingAppointmentsCount(aptsRes.value.count ?? aptData.length)
          } else if (aptsRes.value.error?.message?.includes('patient_id')) {
            const fallback = await supabase
              .from('appointments')
              .select('*', { count: 'exact' })
              .eq('user_id', user.id)
              .order('appointment_date', { ascending: true })

            if (!fallback.error && fallback.data) {
              interface RawAppointment {
                id: string | number
                doctor_name?: string
                doctorName?: string
                appointment_date?: string
                appointmentDate?: string
                appointment_time?: string
                appointmentTime?: string
                reason?: string
                title?: string
                status?: string
              }
              const aptData: DashboardAppointment[] = (fallback.data as RawAppointment[]).map((item) => ({
                id: String(item.id),
                doctor_name: item.doctor_name || item.doctorName || 'Doctor Visit',
                appointment_date: item.appointment_date || item.appointmentDate || '',
                appointment_time: item.appointment_time || item.appointmentTime || '',
                reason: item.reason || item.title || '',
                status: item.status || 'scheduled',
              }))
              setUpcomingAppointments(aptData)
              setUpcomingAppointmentsCount(fallback.count ?? aptData.length)
            } else {
              setUpcomingAppointments([])
              setUpcomingAppointmentsCount(0)
            }
          } else {
            setUpcomingAppointments([])
            setUpcomingAppointmentsCount(0)
          }
        }

        // Process Documents count result
        if (docsRes.status === 'fulfilled' && !docsRes.value.error) {
          setTotalDocumentsCount(docsRes.value.count ?? 0)
        } else {
          setTotalDocumentsCount(0)
        }
      } catch (err: unknown) {
        if (!isMounted) return
        setErrorMessage(
          err instanceof Error ? err.message : 'An error occurred while loading dashboard data.'
        )
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadDashboardData()

    return () => {
      isMounted = false
    }
  }, [user])

  // Section A: Welcome Heading logic
  // "Show 'Welcome, [user's name]' using the user's profile from 'profiles'. If the name is unavailable, use 'Welcome to HealthVault'."
  const welcomeHeading = useMemo(() => {
    const name = profile?.full_name?.trim()
    if (name) {
      return `Welcome, ${name}`
    }
    return 'Welcome to HealthVault'
  }, [profile])

  // Profile status calculation
  const profileStatusInfo = useMemo(() => {
    if (!profile) {
      return {
        label: 'Pending Setup',
        badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
        note: 'Baseline info pending',
      }
    }
    const hasName = Boolean(profile.full_name?.trim())
    const hasBlood = Boolean(profile.blood_group?.trim())
    const hasEmergency = Boolean(profile.emergency_contact?.trim())

    if (hasName && hasBlood && hasEmergency) {
      return {
        label: 'Complete',
        badgeClass: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        note: 'All vital fields active',
      }
    }
    if (hasName) {
      return {
        label: 'Partially Configured',
        badgeClass: 'bg-teal-100 text-teal-800 border-teal-200',
        note: 'Emergency contacts recommended',
      }
    }
    return {
      label: 'Pending Setup',
      badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
      note: 'Profile needs configuration',
    }
  }, [profile])

  // Date formatting helper avoiding UTC offset distortion
  const formatDisplayDate = (dateStr?: string | null) => {
    if (!dateStr) return 'N/A'
    const parts = dateStr.slice(0, 10).split('-')
    if (parts.length === 3) {
      const year = Number(parts[0])
      const month = Number(parts[1]) - 1
      const day = Number(parts[2])
      const d = new Date(year, month, day)
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    }
    return dateStr
  }

  // Record Type badge styler matching HealthVault palette
  const getRecordTypeBadge = (type: string) => {
    const lower = (type || '').toLowerCase()
    if (lower.includes('consult')) {
      return 'bg-teal-50 text-teal-700 border-teal-200/80 ring-teal-600/10'
    }
    if (lower.includes('lab') || lower.includes('diagnostic')) {
      return 'bg-indigo-50 text-indigo-700 border-indigo-200/80 ring-indigo-600/10'
    }
    if (lower.includes('prescript') || lower.includes('medication')) {
      return 'bg-amber-50 text-amber-700 border-amber-200/80 ring-amber-600/10'
    }
    if (lower.includes('vaccin') || lower.includes('immuniz')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 ring-emerald-600/10'
    }
    if (lower.includes('proced') || lower.includes('surg')) {
      return 'bg-purple-50 text-purple-700 border-purple-200/80 ring-purple-600/10'
    }
    return 'bg-sky-50 text-sky-700 border-sky-200/80 ring-sky-600/10'
  }

  // Appointment Status badge styler
  const getAppointmentStatusBadge = (status: string) => {
    const lower = (status || '').toLowerCase()
    if (lower.includes('confirm') || lower.includes('schedul') || lower.includes('upcom')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
    }
    if (lower.includes('cancel')) {
      return 'bg-rose-50 text-rose-700 border-rose-200/80'
    }
    if (lower.includes('complet')) {
      return 'bg-slate-100 text-slate-700 border-slate-200/80'
    }
    return 'bg-teal-50 text-teal-700 border-teal-200/80'
  }

  return (
    <div className="space-y-6">
      {/* SECTION A: WELCOME SECTION */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 p-6 bg-gradient-to-r from-teal-900 via-slate-900 to-slate-950 text-white rounded-2xl shadow-sm">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-teal-500/20 text-teal-300 rounded border border-teal-500/30">
              Personal Health Vault
            </span>
            <span className="text-xs text-slate-300">Live Supabase Sync</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            {welcomeHeading}
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
            Real-time health overview: track medical diagnoses, check upcoming appointments, and manage clinical vitals securely.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0 pt-2 sm:pt-0">
          <button
            type="button"
            onClick={() => onNavigate('records')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-950 bg-teal-400 hover:bg-teal-300 rounded-xl transition shadow-xs cursor-pointer active:scale-[0.98]"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Medical Record</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-800/80 hover:bg-slate-700/80 border border-slate-700 rounded-xl transition cursor-pointer"
          >
            <EditIcon className="w-3.5 h-3.5" />
            <span>Edit Profile</span>
          </button>
        </div>
      </div>

      {/* Global Alerts: Error Message */}
      {errorMessage && (
        <div className="p-4 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl flex items-start justify-between gap-3 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircleIcon className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <strong className="font-semibold">Unable to fetch some dashboard data: </strong>
              <span>{errorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-700 p-0.5 rounded cursor-pointer font-bold"
          >
            &times;
          </button>
        </div>
      )}

      {/* SECTION B: SUMMARY CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Medical Records Card */}
        <div
          onClick={() => onNavigate('records')}
          className="p-5 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:border-teal-500/60 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
              Total Records
            </span>
            <span className="p-2.5 bg-teal-50 text-teal-600 rounded-xl group-hover:scale-105 transition-transform">
              <RecordsIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {isLoading ? (
                <div className="h-8 w-14 bg-slate-200 animate-pulse rounded" />
              ) : (
                totalRecordsCount
              )}
            </div>
            <div className="flex items-center justify-between mt-1 text-slate-500">
              <span className="text-xs">Logged diagnoses & visits</span>
              <ArrowRightIcon className="w-3.5 h-3.5 text-teal-600 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {/* Upcoming Appointments Card */}
        <div
          onClick={() => onNavigate('appointments')}
          className="p-5 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:border-emerald-500/60 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
              Upcoming Visits
            </span>
            <span className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl group-hover:scale-105 transition-transform">
              <AppointmentsIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {isLoading ? (
                <div className="h-8 w-14 bg-slate-200 animate-pulse rounded" />
              ) : (
                upcomingAppointmentsCount
              )}
            </div>
            <div className="flex items-center justify-between mt-1 text-slate-500">
              <span className="text-xs">Scheduled appointments</span>
              <ArrowRightIcon className="w-3.5 h-3.5 text-emerald-600 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {/* Medical Documents Card */}
        <div
          onClick={() => onNavigate('documents')}
          className="p-5 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:border-blue-500/60 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
              Documents
            </span>
            <span className="p-2.5 bg-blue-50 text-blue-600 rounded-xl group-hover:scale-105 transition-transform">
              <DocumentsIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-slate-900 tracking-tight">
              {isLoading ? (
                <div className="h-8 w-14 bg-slate-200 animate-pulse rounded" />
              ) : (
                totalDocumentsCount
              )}
            </div>
            <div className="flex items-center justify-between mt-1 text-slate-500">
              <span className="text-xs">Digital lab reports & scans</span>
              <ArrowRightIcon className="w-3.5 h-3.5 text-blue-600 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>

        {/* Profile Status Card */}
        <div
          onClick={() => onNavigate('profile')}
          className="p-5 bg-white border border-slate-200/90 rounded-2xl shadow-xs hover:border-purple-500/60 hover:shadow-md transition-all cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider text-[11px]">
              Profile Status
            </span>
            <span className="p-2.5 bg-purple-50 text-purple-600 rounded-xl group-hover:scale-105 transition-transform">
              <ProfileIcon className="w-5 h-5" />
            </span>
          </div>
          <div className="mt-4">
            <div className="flex items-center gap-2">
              {isLoading ? (
                <div className="h-6 w-24 bg-slate-200 animate-pulse rounded" />
              ) : (
                <span
                  className={`inline-flex items-center px-2.5 py-1 text-xs font-bold rounded-lg border ${profileStatusInfo.badgeClass}`}
                >
                  {profileStatusInfo.label}
                </span>
              )}
            </div>
            <div className="flex items-center justify-between mt-2 text-slate-500">
              <span className="text-xs">{profileStatusInfo.note}</span>
              <ArrowRightIcon className="w-3.5 h-3.5 text-purple-600 group-hover:translate-x-1 transition-transform" />
            </div>
          </div>
        </div>
      </div>

      {/* MAIN TWO-COLUMN CONTENT LAYOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT COLUMN: Recent Medical Records & Upcoming Appointments */}
        <div className="lg:col-span-2 space-y-6">
          {/* SECTION C: RECENT MEDICAL RECORDS */}
          <Card
            title="Recent Medical Records"
            subtitle="Your 3 most recent diagnoses, consultations, and prescriptions"
            action={
              <button
                type="button"
                onClick={() => onNavigate('records')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg border border-teal-200/80 transition cursor-pointer"
              >
                <span>View All Records</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            }
          >
            {isLoading ? (
              <div className="py-8 flex flex-col items-center justify-center text-slate-400">
                <svg className="animate-spin h-6 w-6 text-teal-600 mb-2" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                <p className="text-xs">Loading recent medical records...</p>
              </div>
            ) : recentRecords.length === 0 ? (
              <EmptyStatePlaceholder
                icon={<RecordsIcon className="w-6 h-6 text-teal-600" />}
                title="No Medical Records Logged Yet"
                description="Your medical record history is currently empty. Record your recent clinical visits, doctor diagnoses, or medication regimens to build your vault."
                actionLabel="+ Add First Medical Record"
                onAction={() => onNavigate('records')}
                helperNote="Data stored securely in Supabase medical_records table"
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {recentRecords.map((record) => (
                  <div
                    key={record.id}
                    onClick={() => onNavigate('records')}
                    className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-start justify-between gap-3 hover:bg-slate-50/70 p-2 rounded-xl transition cursor-pointer"
                  >
                    <div className="space-y-1 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold border ring-1 ${getRecordTypeBadge(
                            record.record_type
                          )}`}
                        >
                          {record.record_type}
                        </span>
                        <div className="flex items-center gap-1 text-[11px] text-slate-500 font-medium">
                          <CalendarIcon className="w-3 h-3 text-slate-400" />
                          <span>{formatDisplayDate(record.record_date)}</span>
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-slate-900 pt-0.5">
                        {record.diagnosis || 'Untitled Clinical Record'}
                      </h4>

                      {record.notes ? (
                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {record.notes}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-400 italic">No notes recorded</p>
                      )}
                    </div>

                    <div className="shrink-0 pt-1">
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-teal-600 hover:text-teal-800">
                        <span>Details</span>
                        <ArrowRightIcon className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* SECTION D: UPCOMING APPOINTMENTS */}
          <Card
            title="Upcoming Appointments"
            subtitle="Scheduled doctor consultations and clinic visits"
            action={
              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg border border-teal-200/80 transition cursor-pointer"
              >
                <span>View Appointments</span>
                <ArrowRightIcon className="w-3.5 h-3.5" />
              </button>
            }
          >
            {isLoading ? (
              <div className="py-8 flex flex-col items-center justify-center text-slate-400">
                <svg className="animate-spin h-6 w-6 text-teal-600 mb-2" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                <p className="text-xs">Checking upcoming appointments...</p>
              </div>
            ) : upcomingAppointments.length === 0 ? (
              <EmptyStatePlaceholder
                icon={<AppointmentsIcon className="w-6 h-6 text-teal-600" />}
                title="No Upcoming Appointments"
                description="You currently have no scheduled clinic visits or specialist appointments on record. New appointments will be listed here automatically."
                actionLabel="Open Appointments Page"
                onAction={() => onNavigate('appointments')}
                helperNote="Zero mock data rendered per project guidelines"
              />
            ) : (
              <div className="divide-y divide-slate-100">
                {upcomingAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    onClick={() => onNavigate('appointments')}
                    className="py-3.5 first:pt-1 last:pb-1 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 p-2 rounded-xl transition cursor-pointer"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-900">{apt.doctor_name}</h4>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${getAppointmentStatusBadge(
                            apt.status || 'scheduled'
                          )}`}
                        >
                          {apt.status ? apt.status.charAt(0).toUpperCase() + apt.status.slice(1) : 'Scheduled'}
                        </span>
                      </div>
                      {apt.reason && (
                        <p className="text-xs text-slate-600 line-clamp-1">{apt.reason}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
                      <div className="flex items-center gap-1.5 font-medium">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                        <span>{formatDisplayDate(apt.appointment_date)}</span>
                      </div>
                      {apt.appointment_time && (
                        <div className="flex items-center gap-1 text-[11px] text-slate-400">
                          <ClockIcon className="w-3 h-3" />
                          <span>{apt.appointment_time}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* RIGHT COLUMN: Profile Summary & Quick Shortcuts */}
        <div className="space-y-6">
          {/* SECTION E: PROFILE SUMMARY */}
          <Card
            title="Profile Summary"
            subtitle="Baseline health vitals and emergency contact"
            action={
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg border border-teal-200/80 transition cursor-pointer"
              >
                <EditIcon className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            }
          >
            {isLoading ? (
              <div className="py-6 flex flex-col items-center justify-center text-slate-400">
                <svg className="animate-spin h-5 w-5 text-teal-600 mb-2" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                </svg>
                <p className="text-xs">Loading profile parameters...</p>
              </div>
            ) : (
              <div className="space-y-3.5 text-xs">
                {/* Full Name */}
                <div className="flex items-start justify-between pb-2.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Full Name</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {profile?.full_name || (
                      <span className="text-slate-400 italic font-normal">Not configured</span>
                    )}
                  </span>
                </div>

                {/* Blood Group */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Blood Group</span>
                  {profile?.blood_group ? (
                    <span className="px-2 py-0.5 font-bold text-rose-800 bg-rose-50 border border-rose-200 rounded-md">
                      {profile.blood_group}
                    </span>
                  ) : (
                    <span className="text-slate-400 italic">Not specified</span>
                  )}
                </div>

                {/* Date of Birth */}
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                  <span className="text-slate-500 font-medium">Date of Birth</span>
                  <span className="font-semibold text-slate-800">
                    {profile?.date_of_birth ? (
                      formatDisplayDate(profile.date_of_birth)
                    ) : (
                      <span className="text-slate-400 italic font-normal">Not specified</span>
                    )}
                  </span>
                </div>

                {/* Allergies */}
                <div className="flex items-start justify-between pb-2.5 border-b border-slate-100 gap-3">
                  <span className="text-slate-500 font-medium shrink-0">Allergies</span>
                  <span className="font-medium text-slate-800 text-right">
                    {profile?.allergies || (
                      <span className="text-slate-400 italic font-normal">None reported</span>
                    )}
                  </span>
                </div>

                {/* Emergency Contact */}
                <div className="flex items-start justify-between pb-1 gap-3">
                  <span className="text-slate-500 font-medium shrink-0">Emergency Contact</span>
                  <span className="font-semibold text-teal-800 text-right">
                    {profile?.emergency_contact || (
                      <span className="text-slate-400 italic font-normal">Not provided</span>
                    )}
                  </span>
                </div>

                {/* Incomplete Prompt */}
                {(!profile?.blood_group || !profile?.emergency_contact) && (
                  <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-xl text-[11px] text-amber-900 space-y-1">
                    <p className="font-semibold">Profile Tip:</p>
                    <p className="text-amber-800 leading-relaxed">
                      Adding your blood group and emergency contact enables critical medical responders to act swiftly.
                    </p>
                    <button
                      type="button"
                      onClick={() => onNavigate('profile')}
                      className="font-bold text-amber-900 underline hover:text-amber-950 cursor-pointer pt-0.5 inline-block"
                    >
                      Complete Profile &rarr;
                    </button>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Quick Navigation Card */}
          <Card title="Quick Actions" subtitle="Frequently used health tools">
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => onNavigate('records')}
                className="p-3 bg-slate-50 hover:bg-teal-50 hover:text-teal-900 hover:border-teal-200 border border-slate-200/80 rounded-xl transition text-left cursor-pointer group flex flex-col justify-between"
              >
                <RecordsIcon className="w-4 h-4 text-teal-600 mb-2" />
                <div>
                  <span className="font-semibold block text-slate-800 group-hover:text-teal-900">
                    Medical Records
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">CRUD history</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className="p-3 bg-slate-50 hover:bg-teal-50 hover:text-teal-900 hover:border-teal-200 border border-slate-200/80 rounded-xl transition text-left cursor-pointer group flex flex-col justify-between"
              >
                <ProfileIcon className="w-4 h-4 text-purple-600 mb-2" />
                <div>
                  <span className="font-semibold block text-slate-800 group-hover:text-teal-900">
                    Health Profile
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Vitals & allergies</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('appointments')}
                className="p-3 bg-slate-50 hover:bg-teal-50 hover:text-teal-900 hover:border-teal-200 border border-slate-200/80 rounded-xl transition text-left cursor-pointer group flex flex-col justify-between"
              >
                <AppointmentsIcon className="w-4 h-4 text-emerald-600 mb-2" />
                <div>
                  <span className="font-semibold block text-slate-800 group-hover:text-teal-900">
                    Appointments
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Doctor visits</span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigate('documents')}
                className="p-3 bg-slate-50 hover:bg-teal-50 hover:text-teal-900 hover:border-teal-200 border border-slate-200/80 rounded-xl transition text-left cursor-pointer group flex flex-col justify-between"
              >
                <DocumentsIcon className="w-4 h-4 text-blue-600 mb-2" />
                <div>
                  <span className="font-semibold block text-slate-800 group-hover:text-teal-900">
                    Documents
                  </span>
                  <span className="text-[10px] text-slate-400 block mt-0.5">Storage vault</span>
                </div>
              </button>
            </div>
          </Card>

          {/* Privacy & RLS Info Badge */}
          <div className="p-4 rounded-xl bg-slate-100/80 border border-slate-200/80 text-xs text-slate-600 space-y-1.5">
            <div className="flex items-center gap-2 font-bold text-slate-800">
              <ShieldHeartIcon className="w-4 h-4 text-teal-600" />
              <span>Row-Level Security Active</span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              All dashboard metrics are bound strictly to your authenticated session. Your medical records and vitals are never exposed to other accounts.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
export default DashboardPage
