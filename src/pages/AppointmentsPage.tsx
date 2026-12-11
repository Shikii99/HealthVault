import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Card } from '../components/common/Card'
import { EmptyStatePlaceholder } from '../components/common/EmptyStatePlaceholder'
import {
  AppointmentsIcon,
  EditIcon,
  TrashIcon,
  PlusIcon,
  SearchIcon,
  CalendarIcon,
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  InfoIcon,
} from '../components/common/Icons'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabase'
import type { AppointmentRow, AppointmentStatus } from '../types'

/**
 * Strict database mapping dictionary for PostgreSQL check constraint:
 * check (status in ('scheduled', 'completed', 'cancelled'))
 *
 * Explicitly maps both capitalized UI labels ('Scheduled', 'Completed', 'Cancelled')
 * and lowercase values to the exact database allowed values.
 */
const STATUS_DB_MAP: Record<string, 'scheduled' | 'completed' | 'cancelled'> = {
  Scheduled: 'scheduled',
  Completed: 'completed',
  Cancelled: 'cancelled',
  scheduled: 'scheduled',
  completed: 'completed',
  cancelled: 'cancelled',
  SCHEDULED: 'scheduled',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
}

/**
 * Runtime mapper: Guarantees that whatever is passed from UI state or input
 * is converted to exact lowercase database values: 'scheduled' | 'completed' | 'cancelled'.
 * Default fallback is always 'scheduled'.
 */
const mapStatusToDb = (rawStatus: unknown): AppointmentStatus => {
  if (typeof rawStatus !== 'string' || !rawStatus.trim()) {
    return 'scheduled'
  }
  const clean = rawStatus.trim()
  if (STATUS_DB_MAP[clean]) {
    return STATUS_DB_MAP[clean]
  }
  const lower = clean.toLowerCase()
  if (lower === 'completed') return 'completed'
  if (lower === 'cancelled') return 'cancelled'
  return 'scheduled'
}

/**
 * Display mapper: Converts stored database lowercase values ('scheduled', 'completed', 'cancelled')
 * into user-friendly capitalized UI labels ('Scheduled', 'Completed', 'Cancelled').
 */
const toDisplayStatus = (statusStr?: string | null): 'Scheduled' | 'Completed' | 'Cancelled' => {
  const dbVal = mapStatusToDb(statusStr)
  if (dbVal === 'completed') return 'Completed'
  if (dbVal === 'cancelled') return 'Cancelled'
  return 'Scheduled'
}

export const AppointmentsPage: React.FC = () => {
  const { user } = useAuth()

  // Data states
  const [appointments, setAppointments] = useState<AppointmentRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedStatusFilter, setSelectedStatusFilter] = useState<string>('All')
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')

  // Form Modal states: status defaults to 'Scheduled' for UI presentation
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [editingAppointmentId, setEditingAppointmentId] = useState<string | null>(null)
  const [doctorName, setDoctorName] = useState('')
  const [appointmentDate, setAppointmentDate] = useState('')
  const [reason, setReason] = useState('')
  const [status, setStatus] = useState<string>('Scheduled')
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Delete Confirmation Modal states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [appointmentToDelete, setAppointmentToDelete] = useState<AppointmentRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Detail View Modal state
  const [selectedAppointmentForDetail, setSelectedAppointmentForDetail] = useState<AppointmentRow | null>(null)

  // Quick Status updating state (tracks which appointment is being updated)
  const [updatingStatusId, setUpdatingStatusId] = useState<string | null>(null)

  // 1. Fetch appointments strictly for the authenticated user (patient_id = user.id)
  const fetchAppointments = useCallback(async () => {
    if (!user) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const { data, error } = await supabase
        .from('appointments')
        .select('*')
        .eq('patient_id', user.id)
        .order('appointment_date', { ascending: true })

      if (error) {
        setErrorMessage(error.message)
      } else {
        setAppointments((data as AppointmentRow[]) || [])
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to retrieve appointments from Supabase.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    let isMounted = true

    const loadAppointments = async () => {
      if (!user) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      try {
        const { data, error } = await supabase
          .from('appointments')
          .select('*')
          .eq('patient_id', user.id)
          .order('appointment_date', { ascending: true })

        if (!isMounted) return

        if (error) {
          setErrorMessage(error.message)
        } else {
          setAppointments((data as AppointmentRow[]) || [])
        }
      } catch (err: unknown) {
        if (!isMounted) return
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to retrieve appointments from Supabase.'
        )
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadAppointments()

    return () => {
      isMounted = false
    }
  }, [user])

  // Helper: auto-dismiss success notification toast
  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg)
    window.setTimeout(() => {
      setSuccessMessage((prev) => (prev === msg ? null : prev))
    }, 4500)
  }

  // Open Create Modal - initializes form status to 'Scheduled'
  const handleOpenCreateModal = () => {
    const today = new Date().toISOString().split('T')[0]
    setFormMode('create')
    setEditingAppointmentId(null)
    setDoctorName('')
    setAppointmentDate(today)
    setReason('')
    setStatus('Scheduled')
    setFormError(null)
    setIsFormOpen(true)
  }

  // Open Edit Modal - populates form status with capitalized display value
  const handleOpenEditModal = (apt: AppointmentRow) => {
    setFormMode('edit')
    setEditingAppointmentId(apt.id)
    setDoctorName(apt.doctor_name || '')
    setAppointmentDate(apt.appointment_date ? apt.appointment_date.slice(0, 10) : '')
    setReason(apt.reason || '')
    setStatus(toDisplayStatus(apt.status))
    setFormError(null)
    setIsFormOpen(true)
  }

  // Open Delete Confirmation Modal
  const handleOpenDeleteModal = (apt: AppointmentRow) => {
    setAppointmentToDelete(apt)
    setIsDeleteModalOpen(true)
  }

  // Handle Create or Edit Form Submission
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError(null)

    // Validations
    if (!doctorName.trim()) {
      setFormError('Please enter a Doctor Name.')
      return
    }

    if (!appointmentDate) {
      setFormError('Please select a valid Appointment Date.')
      return
    }

    // Explicitly convert form state ('Scheduled' | 'Completed' | 'Cancelled')
    // to exact PostgreSQL lowercase database value ('scheduled' | 'completed' | 'cancelled')
    const dbStatus: 'scheduled' | 'completed' | 'cancelled' = mapStatusToDb(status)

    setIsSubmitting(true)

    try {
      // 1. Get the current authenticated user using supabase.auth.getUser()
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser()

      if (authError || !user) {
        setFormError(authError?.message || 'Authentication required. Please log in.')
        setIsSubmitting(false)
        return
      }

      // 3. Before inserting an appointment, check whether a profiles row exists with id = user.id
      const { data: profile, error: profileCheckError } = await supabase
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle()

      if (profileCheckError) {
        setFormError(profileCheckError.message)
        setIsSubmitting(false)
        return
      }

      // 4. If the profile does not exist, create a minimal profile row:
      //    - id: user.id
      //    - full_name: user.user_metadata?.full_name if available, otherwise user.email
      if (!profile) {
        const fullName = user.user_metadata?.full_name || user.email || null
        const { error: profileInsertError } = await supabase
          .from('profiles')
          .insert([
            {
              id: user.id,
              full_name: fullName,
            },
          ])

        if (profileInsertError) {
          const isConflict =
            profileInsertError.code === '23505' ||
            profileInsertError.message?.toLowerCase().includes('duplicate')
          if (!isConflict) {
            setFormError(profileInsertError.message)
            setIsSubmitting(false)
            return
          }
        }
      }

      if (formMode === 'create') {
        // 5. Only after the profile exists, insert the appointment.
        // 2. Use user.id as appointments.patient_id. Never use a user-entered patient ID.
        // Sends strictly lowercase database value: 'scheduled' | 'completed' | 'cancelled'
        const newPayload = {
          patient_id: user.id,
          doctor_name: doctorName.trim(),
          appointment_date: appointmentDate,
          reason: reason.trim() || null,
          status: dbStatus,
        }

        const { error } = await supabase.from('appointments').insert([newPayload])

        if (error) {
          setFormError(error.message)
          return
        }

        setIsFormOpen(false)
        triggerSuccess('Appointment created successfully!')
        await fetchAppointments()
      } else {
        // Edit Mode: updates existing appointment while strictly verifying user's patient_id
        if (!editingAppointmentId) return

        const updatePayload = {
          doctor_name: doctorName.trim(),
          appointment_date: appointmentDate,
          reason: reason.trim() || null,
          status: dbStatus,
        }

        const { error } = await supabase
          .from('appointments')
          .update(updatePayload)
          .eq('id', editingAppointmentId)
          .eq('patient_id', user.id)

        if (error) {
          setFormError(error.message)
          return
        }

        setIsFormOpen(false)
        triggerSuccess('Appointment updated successfully!')
        await fetchAppointments()
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Confirm and Execute Delete Action
  const handleConfirmDelete = async () => {
    if (!user || !appointmentToDelete) return

    setIsDeleting(true)
    setErrorMessage(null)

    try {
      const { error } = await supabase
        .from('appointments')
        .delete()
        .eq('id', appointmentToDelete.id)
        .eq('patient_id', user.id)

      if (error) {
        setErrorMessage(error.message)
      } else {
        setIsDeleteModalOpen(false)
        setAppointmentToDelete(null)
        triggerSuccess('Appointment deleted successfully.')
        await fetchAppointments()
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete appointment from Supabase.'
      )
    } finally {
      setIsDeleting(false)
    }
  }

  // Quick Status change directly from table / card: explicitly maps input to lowercase database value
  const handleQuickStatusChange = async (apt: AppointmentRow, newStatus: string) => {
    if (!user || updatingStatusId) return

    const dbStatus: 'scheduled' | 'completed' | 'cancelled' = mapStatusToDb(newStatus)
    setUpdatingStatusId(apt.id)
    setErrorMessage(null)

    try {
      const { error } = await supabase
        .from('appointments')
        .update({ status: dbStatus })
        .eq('id', apt.id)
        .eq('patient_id', user.id)

      if (error) {
        setErrorMessage(error.message)
      } else {
        triggerSuccess(`Appointment with ${apt.doctor_name} marked as ${toDisplayStatus(dbStatus)}.`)
        await fetchAppointments()
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to update appointment status.'
      )
    } finally {
      setUpdatingStatusId(null)
    }
  }

  // Format date string safely into localized text (e.g., "Oct 28, 2026")
  const formatDisplayDate = (dateStr: string) => {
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

  // Badge styling for status
  const getStatusBadge = (statusStr?: string | null) => {
    const dbStatus = mapStatusToDb(statusStr)
    if (dbStatus === 'scheduled') {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 ring-emerald-600/10'
    }
    if (dbStatus === 'completed') {
      return 'bg-blue-50 text-blue-700 border-blue-200/80 ring-blue-600/10'
    }
    if (dbStatus === 'cancelled') {
      return 'bg-rose-50 text-rose-700 border-rose-200/80 ring-rose-600/10'
    }
    return 'bg-slate-50 text-slate-700 border-slate-200/80 ring-slate-600/10'
  }

  // Status indicator dot
  const getStatusDot = (statusStr?: string | null) => {
    const dbStatus = mapStatusToDb(statusStr)
    if (dbStatus === 'scheduled') {
      return 'bg-emerald-500'
    }
    if (dbStatus === 'completed') {
      return 'bg-blue-500'
    }
    if (dbStatus === 'cancelled') {
      return 'bg-rose-500'
    }
    return 'bg-slate-400'
  }

  // Filter & Search Logic
  const filteredAppointments = useMemo(() => {
    return appointments.filter((apt) => {
      // Filter by status using normalized database status value
      if (selectedStatusFilter !== 'All') {
        const filterDbVal = mapStatusToDb(selectedStatusFilter)
        if (mapStatusToDb(apt.status) !== filterDbVal) {
          return false
        }
      }

      // Filter by search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim()
        const matchesDoctor = apt.doctor_name?.toLowerCase().includes(query)
        const matchesReason = apt.reason?.toLowerCase().includes(query)
        const matchesDate = apt.appointment_date?.toLowerCase().includes(query)
        const matchesStatus =
          (apt.status || '').toLowerCase().includes(query) ||
          toDisplayStatus(apt.status).toLowerCase().includes(query)
        return Boolean(matchesDoctor || matchesReason || matchesDate || matchesStatus)
      }

      return true
    })
  }, [appointments, selectedStatusFilter, searchQuery])

  // Count by category for filter pills
  const counts = useMemo(() => {
    return {
      all: appointments.length,
      scheduled: appointments.filter((a) => mapStatusToDb(a.status) === 'scheduled').length,
      completed: appointments.filter((a) => mapStatusToDb(a.status) === 'completed').length,
      cancelled: appointments.filter((a) => mapStatusToDb(a.status) === 'cancelled').length,
    }
  }, [appointments])

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Appointments</h1>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-teal-100 text-teal-800 rounded-full">
              {appointments.length} {appointments.length === 1 ? 'Appointment' : 'Appointments'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Track and manage doctor visits, specialist follow-ups, and clinic consultations securely.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 rounded-xl shadow-xs transition hover:shadow-sm cursor-pointer active:scale-[0.98]"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Appointment</span>
          </button>
        </div>
      </div>

      {/* Global Alerts: Error Message */}
      {errorMessage && (
        <div className="p-3.5 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl flex items-start justify-between gap-3 animate-in fade-in">
          <div className="flex items-start gap-2.5">
            <AlertCircleIcon className="w-4 h-4 shrink-0 text-rose-600 mt-0.5" />
            <div>
              <strong className="font-semibold">Error: </strong>
              <span>{errorMessage}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-rose-500 hover:text-rose-700 p-0.5 rounded cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Alerts: Success Message */}
      {successMessage && (
        <div className="p-3.5 text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 animate-in fade-in">
          <div className="flex items-center gap-2.5">
            <span className="p-1 bg-emerald-200 text-emerald-800 rounded-full shrink-0">
              <CheckIcon className="w-3.5 h-3.5" />
            </span>
            <span className="font-medium">{successMessage}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-600 hover:text-emerald-800 p-0.5 rounded cursor-pointer"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Security & RLS Compliance Notice */}
      <div className="flex items-start gap-2.5 p-3.5 text-xs text-teal-900 bg-teal-50/70 border border-teal-200/70 rounded-xl">
        <InfoIcon className="w-4 h-4 shrink-0 text-teal-600 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold">Patient Isolation Active:</span> Appointments are automatically linked to your authenticated Supabase ID (<code className="bg-teal-100/80 px-1 py-0.5 rounded text-teal-950 font-mono text-[11px]">patient_id: auth.uid()</code>). Data is protected by PostgreSQL Row-Level Security policies.
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
        {/* Search input */}
        <div className="relative flex-1 max-w-md">
          <SearchIcon className="absolute left-3 top-2.5 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by doctor, reason, status, date..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5"
            >
              <CloseIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Status Filter pills & Layout toggle */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('All')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedStatusFilter === 'All'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('Scheduled')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedStatusFilter === 'Scheduled'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Scheduled ({counts.scheduled})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('Completed')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedStatusFilter === 'Completed'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Completed ({counts.completed})
            </button>
            <button
              type="button"
              onClick={() => setSelectedStatusFilter('Cancelled')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedStatusFilter === 'Cancelled'
                  ? 'bg-rose-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Cancelled ({counts.cancelled})
            </button>
          </div>

          {/* Table vs Cards layout switch */}
          <div className="hidden sm:flex items-center border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2 py-1 text-[11px] font-semibold rounded transition cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Table View
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2 py-1 text-[11px] font-semibold rounded transition cursor-pointer ${
                viewMode === 'cards' ? 'bg-white text-teal-700 shadow-xs' : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Card View
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <Card className="p-12">
          <div className="flex flex-col items-center justify-center text-slate-500">
            <svg className="animate-spin h-8 w-8 text-teal-600 mb-3" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
            </svg>
            <p className="text-sm font-semibold text-slate-700">Loading Appointments...</p>
            <p className="text-xs text-slate-400 mt-0.5">Fetching records from Supabase appointments table</p>
          </div>
        </Card>
      ) : appointments.length === 0 ? (
        <Card>
          <EmptyStatePlaceholder
            icon={<AppointmentsIcon className="w-7 h-7" />}
            title="No Scheduled Appointments"
            description="You have not scheduled any doctor visits or clinic consultations yet. Add an appointment to track your upcoming healthcare appointments."
            actionLabel="+ Add Your First Appointment"
            onAction={handleOpenCreateModal}
            helperNote="Persisted securely in Supabase appointments table"
          />
        </Card>
      ) : filteredAppointments.length === 0 ? (
        <Card className="text-center py-10">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <SearchIcon className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800">No matching appointments found</h3>
            <p className="text-xs text-slate-500">
              No appointments match your search query &quot;{searchQuery}&quot; or the active status filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setSelectedStatusFilter('All')
              }}
              className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        </Card>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW */
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold tracking-wide uppercase text-[11px]">
                  <th scope="col" className="py-3 px-4 w-36">Appointment Date</th>
                  <th scope="col" className="py-3 px-4 min-w-[180px]">Doctor Name</th>
                  <th scope="col" className="py-3 px-4 min-w-[240px]">Reason for Visit</th>
                  <th scope="col" className="py-3 px-4 w-36">Status</th>
                  <th scope="col" className="py-3 px-4 text-right w-32">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredAppointments.map((apt) => (
                  <tr
                    key={apt.id}
                    className="hover:bg-slate-50/70 transition-colors group"
                  >
                    {/* Appointment Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{formatDisplayDate(apt.appointment_date)}</span>
                      </div>
                    </td>

                    {/* Doctor Name */}
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-teal-100/70 text-teal-700 flex items-center justify-center shrink-0 font-bold text-[11px]">
                          {apt.doctor_name ? apt.doctor_name[0].toUpperCase() : 'D'}
                        </div>
                        <span className="truncate max-w-[200px]" title={apt.doctor_name}>
                          {apt.doctor_name}
                        </span>
                      </div>
                    </td>

                    {/* Reason */}
                    <td className="py-3.5 px-4 text-slate-600">
                      {apt.reason ? (
                        <div className="max-w-md">
                          <p className="line-clamp-2 text-slate-600 text-xs leading-relaxed">
                            {apt.reason}
                          </p>
                          {apt.reason.length > 70 && (
                            <button
                              type="button"
                              onClick={() => setSelectedAppointmentForDetail(apt)}
                              className="text-[11px] text-teal-600 hover:text-teal-800 font-medium mt-0.5 cursor-pointer hover:underline"
                            >
                              View full reason
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No reason provided</span>
                      )}
                    </td>

                    {/* Status with Quick Change Selector - Displays Capitalized, stores lowercase */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${getStatusDot(apt.status)}`} />
                        <select
                          value={toDisplayStatus(apt.status)}
                          disabled={updatingStatusId === apt.id}
                          onChange={(e) =>
                            handleQuickStatusChange(apt, e.target.value)
                          }
                          aria-label={`Change status for appointment with ${apt.doctor_name}`}
                          className={`text-[11px] font-semibold py-1 px-2 rounded-md border ring-1 cursor-pointer transition focus:outline-none ${getStatusBadge(
                            apt.status
                          )}`}
                        >
                          <option value="Scheduled">Scheduled</option>
                          <option value="Completed">Completed</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </div>
                    </td>

                    {/* Actions: Edit & Delete */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(apt)}
                          className="p-1.5 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition cursor-pointer"
                          title="Edit Appointment"
                          aria-label={`Edit appointment with ${apt.doctor_name}`}
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDeleteModal(apt)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="Delete Appointment"
                          aria-label={`Delete appointment with ${apt.doctor_name}`}
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2.5 bg-slate-50/60 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span>Showing {filteredAppointments.length} of {appointments.length} appointments</span>
            <span>Sorted by Appointment Date</span>
          </div>
        </div>
      ) : (
        /* RESPONSIVE CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredAppointments.map((apt) => (
            <div
              key={apt.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${getStatusDot(apt.status)}`} />
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ring-1 ${getStatusBadge(
                        apt.status
                      )}`}
                    >
                      {toDisplayStatus(apt.status)}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatDisplayDate(apt.appointment_date)}</span>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 mb-2">
                  <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 font-bold text-xs">
                    {apt.doctor_name ? apt.doctor_name[0].toUpperCase() : 'D'}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 truncate">
                    {apt.doctor_name || 'Doctor Appointment'}
                  </h3>
                </div>

                {apt.reason ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 leading-relaxed mb-4">
                    <p className="line-clamp-4">{apt.reason}</p>
                    {apt.reason.length > 120 && (
                      <button
                        type="button"
                        onClick={() => setSelectedAppointmentForDetail(apt)}
                        className="text-[11px] text-teal-600 hover:text-teal-800 font-medium mt-1 cursor-pointer block hover:underline"
                      >
                        Read full reason...
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic mb-4">No reason or notes recorded.</p>
                )}
              </div>

              {/* Card Footer: Quick Status & Action Buttons */}
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-500">Update Status:</span>
                  <select
                    value={toDisplayStatus(apt.status)}
                    disabled={updatingStatusId === apt.id}
                    onChange={(e) =>
                      handleQuickStatusChange(apt, e.target.value)
                    }
                    className="text-[11px] font-medium py-1 px-2 rounded-lg border border-slate-200 bg-white text-slate-700 cursor-pointer focus:outline-none focus:ring-1 focus:ring-teal-500"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenEditModal(apt)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition cursor-pointer"
                  >
                    <EditIcon className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleOpenDeleteModal(apt)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition cursor-pointer"
                  >
                    <TrashIcon className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT APPOINTMENT MODAL */}
      {isFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-gradient-to-r from-teal-50/50 to-white">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                  <AppointmentsIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {formMode === 'create' ? 'Add New Appointment' : 'Edit Appointment'}
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    {formMode === 'create'
                      ? 'Schedule a clinic visit or doctor consultation'
                      : 'Modify your scheduled consultation details'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleSubmitForm} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2">
                  <AlertCircleIcon className="w-4 h-4 shrink-0 text-rose-600" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Doctor Name */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="apt-doctor-name">
                  Doctor Name <span className="text-rose-500">*</span>
                </label>
                <input
                  id="apt-doctor-name"
                  type="text"
                  required
                  value={doctorName}
                  onChange={(e) => setDoctorName(e.target.value)}
                  placeholder="e.g. Dr. Sarah Jenkins, MD"
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                />
              </div>

              {/* Appointment Date and Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="apt-date">
                    Appointment Date <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="apt-date"
                    type="date"
                    required
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="apt-status">
                    Status <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="apt-status"
                    value={toDisplayStatus(status)}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Completed">Completed</option>
                    <option value="Cancelled">Cancelled</option>
                  </select>
                </div>
              </div>

              {/* Reason for Visit */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="apt-reason">
                  Reason for Visit
                </label>
                <textarea
                  id="apt-reason"
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="e.g. Annual physical exam, review of lab test results, routine blood pressure checkup..."
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-200 rounded-xl text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                />
              </div>

              {/* Patient Isolation Assurance note */}
              <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-[11px] text-slate-500 flex items-center gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-teal-500" />
                <span>Patient ID is automatically assigned to your authenticated account.</span>
              </div>

              {/* Modal Actions */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                      </svg>
                      <span>Saving to Supabase...</span>
                    </>
                  ) : (
                    <span>{formMode === 'create' ? 'Save Appointment' : 'Update Appointment'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && appointmentToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95 p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-full bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <TrashIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Delete Appointment?</h3>
                <p className="text-xs text-slate-500">This action cannot be undone.</p>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-100 rounded-xl text-xs space-y-1 mb-5">
              <p className="font-semibold text-slate-800">
                Doctor: {appointmentToDelete.doctor_name}
              </p>
              <p className="text-slate-600">
                Date: {formatDisplayDate(appointmentToDelete.appointment_date)}
              </p>
              <p className="text-slate-600">
                Status: {toDisplayStatus(appointmentToDelete.status)}
              </p>
              {appointmentToDelete.reason && (
                <p className="text-slate-500 line-clamp-2">
                  Reason: {appointmentToDelete.reason}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteModalOpen(false)
                  setAppointmentToDelete(null)
                }}
                disabled={isDeleting}
                className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl transition cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isDeleting ? (
                  <>
                    <svg className="animate-spin -ml-0.5 mr-1 h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                    </svg>
                    <span>Deleting...</span>
                  </>
                ) : (
                  <span>Delete Appointment</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL VIEW MODAL */}
      {selectedAppointmentForDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95 p-6">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center font-bold text-sm">
                  {selectedAppointmentForDetail.doctor_name
                    ? selectedAppointmentForDetail.doctor_name[0].toUpperCase()
                    : 'D'}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {selectedAppointmentForDetail.doctor_name}
                  </h3>
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${getStatusBadge(
                      selectedAppointmentForDetail.status
                    )}`}
                  >
                    {toDisplayStatus(selectedAppointmentForDetail.status)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAppointmentForDetail(null)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px] uppercase tracking-wider font-semibold">
                  Date
                </span>
                <span className="font-medium text-slate-800">
                  {formatDisplayDate(selectedAppointmentForDetail.appointment_date)}
                </span>
              </div>

              <div>
                <span className="text-slate-400 block text-[11px] uppercase tracking-wider font-semibold">
                  Reason / Clinical Notes
                </span>
                <p className="mt-1 p-3 bg-slate-50 border border-slate-100 rounded-xl text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {selectedAppointmentForDetail.reason || 'No clinical reason recorded.'}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 mt-5 border-t border-slate-100">
              <button
                type="button"
                onClick={() => {
                  const apt = selectedAppointmentForDetail
                  setSelectedAppointmentForDetail(null)
                  handleOpenEditModal(apt)
                }}
                className="px-3.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setSelectedAppointmentForDetail(null)}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-lg transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

export default AppointmentsPage
