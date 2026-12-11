import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { Card } from '../components/common/Card'
import { EmptyStatePlaceholder } from '../components/common/EmptyStatePlaceholder'
import {
  RecordsIcon,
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
import type { MedicalRecordRow } from '../types'

const PRESET_RECORD_TYPES = [
  'Consultation',
  'Lab Result',
  'Prescription',
  'Vaccination',
  'Procedure',
  'Other',
] as const

export const MedicalRecordsPage: React.FC = () => {
  const { user } = useAuth()

  // Data states
  const [records, setRecords] = useState<MedicalRecordRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('All')
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')

  // Form Modal states
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [formMode, setFormMode] = useState<'create' | 'edit'>('create')
  const [editingRecordId, setEditingRecordId] = useState<string | null>(null)
  const [recordDate, setRecordDate] = useState('')
  const [recordType, setRecordType] = useState('Consultation')
  const [customRecordType, setCustomRecordType] = useState('')
  const [diagnosis, setDiagnosis] = useState('')
  const [notes, setNotes] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  // Delete Confirmation Modal states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [recordToDelete, setRecordToDelete] = useState<MedicalRecordRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Detail View Modal state
  const [selectedRecordForDetail, setSelectedRecordForDetail] = useState<MedicalRecordRow | null>(null)

  // 1. Fetch only the authenticated user's records from Supabase
  const fetchRecords = useCallback(async () => {
    if (!user) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const { data, error } = await supabase
        .from('medical_records')
        .select('*')
        .eq('patient_id', user.id)
        .order('record_date', { ascending: false })

      if (error) {
        setErrorMessage(error.message)
      } else {
        setRecords((data as MedicalRecordRow[]) || [])
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to retrieve medical records from Supabase.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    let isMounted = true

    const loadRecords = async () => {
      if (!user) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      try {
        const { data, error } = await supabase
          .from('medical_records')
          .select('*')
          .eq('patient_id', user.id)
          .order('record_date', { ascending: false })

        if (!isMounted) return

        if (error) {
          setErrorMessage(error.message)
        } else {
          setRecords((data as MedicalRecordRow[]) || [])
        }
      } catch (err: unknown) {
        if (!isMounted) return
        setErrorMessage(
          err instanceof Error ? err.message : 'Failed to retrieve medical records from Supabase.'
        )
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    loadRecords()

    return () => {
      isMounted = false
    }
  }, [user])

  // Helper: auto-dismiss success notifications
  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg)
    window.setTimeout(() => {
      setSuccessMessage((prev) => (prev === msg ? null : prev))
    }, 4500)
  }

  // Open Create Modal
  const handleOpenCreateModal = () => {
    const today = new Date().toISOString().split('T')[0]
    setFormMode('create')
    setEditingRecordId(null)
    setRecordDate(today)
    setRecordType('Consultation')
    setCustomRecordType('')
    setDiagnosis('')
    setNotes('')
    setFormError(null)
    setIsFormOpen(true)
  }

  // Open Edit Modal
  const handleOpenEditModal = (rec: MedicalRecordRow) => {
    setFormMode('edit')
    setEditingRecordId(rec.id)
    setRecordDate(rec.record_date ? rec.record_date.slice(0, 10) : '')

    const isPreset = PRESET_RECORD_TYPES.some(
      (preset) => preset.toLowerCase() === rec.record_type?.toLowerCase()
    )

    if (isPreset) {
      const matched = PRESET_RECORD_TYPES.find(
        (preset) => preset.toLowerCase() === rec.record_type?.toLowerCase()
      )
      setRecordType(matched || 'Consultation')
      setCustomRecordType('')
    } else {
      setRecordType('Other')
      setCustomRecordType(rec.record_type || '')
    }

    setDiagnosis(rec.diagnosis || '')
    setNotes(rec.notes || '')
    setFormError(null)
    setIsFormOpen(true)
  }

  // Open Delete Confirmation Modal
  const handleOpenDeleteModal = (rec: MedicalRecordRow) => {
    setRecordToDelete(rec)
    setIsDeleteModalOpen(true)
  }

  // Handle Create or Edit Form Submission
  const handleSubmitForm = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      setFormError('Authentication required. Please log in.')
      return
    }

    setFormError(null)

    // Validation
    if (!recordDate) {
      setFormError('Please select a valid Record Date.')
      return
    }

    const effectiveType =
      recordType === 'Other' ? customRecordType.trim() : recordType.trim()

    if (!effectiveType) {
      setFormError('Please select or specify a Record Type.')
      return
    }

    if (!diagnosis.trim()) {
      setFormError('Please enter a Diagnosis or clinical assessment.')
      return
    }

    setIsSubmitting(true)

    try {
      if (formMode === 'create') {
        // Automatically inject current authenticated user's ID as patient_id
        const newPayload = {
          patient_id: user.id,
          record_date: recordDate,
          record_type: effectiveType,
          diagnosis: diagnosis.trim(),
          notes: notes.trim() || null,
        }

        const { error } = await supabase.from('medical_records').insert([newPayload])

        if (error) {
          setFormError(error.message)
          return
        }

        setIsFormOpen(false)
        triggerSuccess('Medical record added successfully!')
        await fetchRecords()
      } else {
        // Edit Mode: updates existing record while guaranteeing patient_id remains authenticated user's id
        if (!editingRecordId) return

        const updatePayload = {
          record_date: recordDate,
          record_type: effectiveType,
          diagnosis: diagnosis.trim(),
          notes: notes.trim() || null,
        }

        const { error } = await supabase
          .from('medical_records')
          .update(updatePayload)
          .eq('id', editingRecordId)
          .eq('patient_id', user.id)

        if (error) {
          setFormError(error.message)
          return
        }

        setIsFormOpen(false)
        triggerSuccess('Medical record updated successfully!')
        await fetchRecords()
      }
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : 'An unexpected error occurred.')
    } finally {
      setIsSubmitting(false)
    }
  }

  // Confirm and Execute Delete Action
  const handleConfirmDelete = async () => {
    if (!user || !recordToDelete) return

    setIsDeleting(true)
    setErrorMessage(null)

    try {
      const { error } = await supabase
        .from('medical_records')
        .delete()
        .eq('id', recordToDelete.id)
        .eq('patient_id', user.id)

      if (error) {
        setErrorMessage(error.message)
      } else {
        setIsDeleteModalOpen(false)
        setRecordToDelete(null)
        triggerSuccess('Medical record deleted successfully.')
        await fetchRecords()
      }
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete record from Supabase.'
      )
    } finally {
      setIsDeleting(false)
    }
  }

  // Safely format date string into localized readable text (e.g., "Oct 26, 2026")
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

  // Badge styler for different record types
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

  // Filter & Search Logic
  const filteredRecords = useMemo(() => {
    return records.filter((rec) => {
      // Filter by type
      if (selectedTypeFilter !== 'All') {
        const lowerFilter = selectedTypeFilter.toLowerCase()
        const lowerType = (rec.record_type || '').toLowerCase()
        if (selectedTypeFilter === 'Other') {
          const isStandard = ['consult', 'lab', 'prescript', 'vaccin', 'procedure'].some((k) =>
            lowerType.includes(k)
          )
          if (isStandard) return false
        } else if (!lowerType.includes(lowerFilter)) {
          return false
        }
      }

      // Filter by search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase().trim()
        const matchesDiagnosis = rec.diagnosis?.toLowerCase().includes(query)
        const matchesNotes = rec.notes?.toLowerCase().includes(query)
        const matchesType = rec.record_type?.toLowerCase().includes(query)
        const matchesDate = rec.record_date?.toLowerCase().includes(query)
        return Boolean(matchesDiagnosis || matchesNotes || matchesType || matchesDate)
      }

      return true
    })
  }, [records, selectedTypeFilter, searchQuery])

  // Count by category for filter pills
  const counts = useMemo(() => {
    return {
      all: records.length,
      consultations: records.filter((r) => r.record_type?.toLowerCase().includes('consult')).length,
      labResults: records.filter((r) => r.record_type?.toLowerCase().includes('lab')).length,
      prescriptions: records.filter((r) => r.record_type?.toLowerCase().includes('prescript')).length,
      vaccinations: records.filter((r) => r.record_type?.toLowerCase().includes('vaccin')).length,
    }
  }, [records])

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Medical Records</h1>
            <span className="px-2 py-0.5 text-[11px] font-semibold bg-teal-100 text-teal-800 rounded-full">
              {records.length} {records.length === 1 ? 'Record' : 'Records'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Secure clinical history: consultation summaries, clinic diagnoses, prescriptions, and follow-ups.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-gradient-to-r from-teal-600 to-teal-700 hover:from-teal-700 hover:to-teal-800 rounded-xl shadow-xs transition hover:shadow-sm cursor-pointer active:scale-[0.98]"
          >
            <PlusIcon className="w-4 h-4" />
            <span>Add Medical Record</span>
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
          <span className="font-semibold">Patient Isolation Active:</span> Medical records are automatically bound to your authenticated Supabase ID (<code className="bg-teal-100/80 px-1 py-0.5 rounded text-teal-950 font-mono text-[11px]">auth.uid()</code>). Data is protected by PostgreSQL Row-Level Security policies.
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
            placeholder="Search diagnosis, clinical notes, record type..."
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

        {/* Filter categories & view toggle */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('All')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedTypeFilter === 'All'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Consult')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedTypeFilter === 'Consult'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Consultations ({counts.consultations})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Lab')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedTypeFilter === 'Lab'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Lab Results ({counts.labResults})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Prescript')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedTypeFilter === 'Prescript'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Prescriptions ({counts.prescriptions})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Vaccin')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                selectedTypeFilter === 'Vaccin'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Vaccines ({counts.vaccinations})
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
            <p className="text-sm font-semibold text-slate-700">Loading Medical Records...</p>
            <p className="text-xs text-slate-400 mt-0.5">Querying records from Supabase PostgreSQL</p>
          </div>
        </Card>
      ) : records.length === 0 ? (
        <Card>
          <EmptyStatePlaceholder
            icon={<RecordsIcon className="w-7 h-7" />}
            title="No Medical Records Logged"
            description="You have not created any medical records yet. Log your doctor consultations, clinic diagnoses, prescriptions, and lab visits to build your personal health history."
            actionLabel="+ Add Your First Record"
            onAction={handleOpenCreateModal}
            helperNote="Persisted securely in Supabase medical_records table"
          />
        </Card>
      ) : filteredRecords.length === 0 ? (
        <Card className="text-center py-10">
          <div className="max-w-md mx-auto space-y-3">
            <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-500 flex items-center justify-center mx-auto">
              <SearchIcon className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-800">No matching medical records</h3>
            <p className="text-xs text-slate-500">
              No records match your search query &quot;{searchQuery}&quot; or the active category filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setSelectedTypeFilter('All')
              }}
              className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        </Card>
      ) : viewMode === 'table' ? (
        /* TABLE VIEW (Responsive on Desktop, cleanly scrolls horizontally on compact screens) */
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-600 font-semibold tracking-wide uppercase text-[11px]">
                  <th scope="col" className="py-3 px-4 w-32">Record Date</th>
                  <th scope="col" className="py-3 px-4 w-40">Record Type</th>
                  <th scope="col" className="py-3 px-4 min-w-[200px]">Diagnosis</th>
                  <th scope="col" className="py-3 px-4 min-w-[260px]">Clinical Notes</th>
                  <th scope="col" className="py-3 px-4 text-right w-28">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredRecords.map((record) => (
                  <tr
                    key={record.id}
                    className="hover:bg-slate-50/70 transition-colors group"
                  >
                    {/* Record Date */}
                    <td className="py-3.5 px-4 whitespace-nowrap font-medium text-slate-900">
                      <div className="flex items-center gap-1.5">
                        <CalendarIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{formatDisplayDate(record.record_date)}</span>
                      </div>
                    </td>

                    {/* Record Type Badge */}
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold border ring-1 ${getRecordTypeBadge(
                          record.record_type
                        )}`}
                      >
                        {record.record_type}
                      </span>
                    </td>

                    {/* Diagnosis */}
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      <span className="line-clamp-2">{record.diagnosis || '—'}</span>
                    </td>

                    {/* Clinical Notes */}
                    <td className="py-3.5 px-4 text-slate-600">
                      {record.notes ? (
                        <div className="max-w-md">
                          <p className="line-clamp-2 text-slate-600 text-xs leading-relaxed">
                            {record.notes}
                          </p>
                          {record.notes.length > 80 && (
                            <button
                              type="button"
                              onClick={() => setSelectedRecordForDetail(record)}
                              className="text-[11px] text-teal-600 hover:text-teal-800 font-medium mt-0.5 cursor-pointer hover:underline"
                            >
                              View full note
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400 italic">No notes recorded</span>
                      )}
                    </td>

                    {/* Actions: Edit & Delete */}
                    <td className="py-3.5 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenEditModal(record)}
                          className="p-1.5 text-slate-500 hover:text-teal-600 hover:bg-teal-50 rounded-lg transition cursor-pointer"
                          title="Edit Record"
                          aria-label={`Edit record for ${record.diagnosis}`}
                        >
                          <EditIcon className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenDeleteModal(record)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                          title="Delete Record"
                          aria-label={`Delete record for ${record.diagnosis}`}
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
            <span>Showing {filteredRecords.length} of {records.length} records</span>
            <span>Sorted by Record Date (Newest first)</span>
          </div>
        </div>
      ) : (
        /* RESPONSIVE CARDS VIEW */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRecords.map((record) => (
            <div
              key={record.id}
              className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-semibold border ring-1 ${getRecordTypeBadge(
                      record.record_type
                    )}`}
                  >
                    {record.record_type}
                  </span>
                  <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                    <CalendarIcon className="w-3.5 h-3.5 text-slate-400" />
                    <span>{formatDisplayDate(record.record_date)}</span>
                  </div>
                </div>

                <h3 className="text-base font-semibold text-slate-900 mb-2">
                  {record.diagnosis || 'Untitled Clinical Record'}
                </h3>

                {record.notes ? (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-xs text-slate-600 leading-relaxed mb-4">
                    <p className="line-clamp-4">{record.notes}</p>
                    {record.notes.length > 120 && (
                      <button
                        type="button"
                        onClick={() => setSelectedRecordForDetail(record)}
                        className="text-[11px] text-teal-600 hover:text-teal-800 font-medium mt-1 cursor-pointer block hover:underline"
                      >
                        Read more...
                      </button>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 italic mb-4">No additional notes provided.</p>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleOpenEditModal(record)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition cursor-pointer"
                >
                  <EditIcon className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleOpenDeleteModal(record)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg transition cursor-pointer"
                >
                  <TrashIcon className="w-3.5 h-3.5" />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* CREATE / EDIT MEDICAL RECORD MODAL */}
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
                  <RecordsIcon className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    {formMode === 'create' ? 'Add Medical Record' : 'Edit Medical Record'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {formMode === 'create'
                      ? 'Record a new diagnosis, consultation, or lab result'
                      : 'Update diagnosis details, record type, or clinical notes'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                disabled={isSubmitting}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer disabled:opacity-50"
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

              {/* Record Date */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Record Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={recordDate}
                  onChange={(e) => setRecordDate(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                />
              </div>

              {/* Record Type */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Record Type <span className="text-rose-500">*</span>
                </label>
                <select
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                >
                  {PRESET_RECORD_TYPES.map((preset) => (
                    <option key={preset} value={preset}>
                      {preset}
                    </option>
                  ))}
                </select>

                {recordType === 'Other' && (
                  <div className="mt-2">
                    <input
                      type="text"
                      placeholder="Specify custom record type (e.g., Physical Therapy)"
                      value={customRecordType}
                      onChange={(e) => setCustomRecordType(e.target.value)}
                      className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
                      required
                    />
                  </div>
                )}
              </div>

              {/* Diagnosis */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Diagnosis / Assessment <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Acute Upper Respiratory Infection, Mild Hypertension"
                  value={diagnosis}
                  onChange={(e) => setDiagnosis(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition placeholder:text-slate-400"
                />
              </div>

              {/* Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Clinical Notes / Treatment Plan
                </label>
                <textarea
                  rows={4}
                  placeholder="Physician recommendations, prescription dosage instructions, lab findings, or scheduled follow-up..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs bg-white border border-slate-300 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition placeholder:text-slate-400 resize-y"
                />
              </div>

              {/* Form Action Controls */}
              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsFormOpen(false)}
                  disabled={isSubmitting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                      </svg>
                      <span>Saving to Supabase...</span>
                    </>
                  ) : (
                    <span>{formMode === 'create' ? 'Save Medical Record' : 'Update Record'}</span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {isDeleteModalOpen && recordToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in"
          role="alertdialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-md bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95">
            <div className="p-6">
              <div className="flex items-start gap-3.5 mb-4">
                <div className="w-10 h-10 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                  <TrashIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Delete Medical Record?</h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Are you sure you want to delete this record from Supabase? This action cannot be undone.
                  </p>
                </div>
              </div>

              {/* Record Summary Box */}
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 mb-5 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Record Date:</span>
                  <span className="font-semibold text-slate-800">
                    {formatDisplayDate(recordToDelete.record_date)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Record Type:</span>
                  <span className="font-semibold text-slate-800">{recordToDelete.record_type}</span>
                </div>
                <div className="flex items-start justify-between gap-2 pt-1 border-t border-slate-200/50">
                  <span className="text-slate-500 shrink-0">Diagnosis:</span>
                  <span className="font-semibold text-slate-900 text-right truncate">
                    {recordToDelete.diagnosis || 'Untitled'}
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsDeleteModalOpen(false)}
                  disabled={isDeleting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-xs transition cursor-pointer disabled:opacity-60"
                >
                  {isDeleting ? (
                    <>
                      <svg className="animate-spin h-3.5 w-3.5 text-white" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                      </svg>
                      <span>Deleting...</span>
                    </>
                  ) : (
                    <span>Delete Record</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DETAIL NOTE VIEWER MODAL */}
      {selectedRecordForDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-xs animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="relative w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${getRecordTypeBadge(
                    selectedRecordForDetail.record_type
                  )}`}
                >
                  {selectedRecordForDetail.record_type}
                </span>
                <span className="text-xs text-slate-500">
                  {formatDisplayDate(selectedRecordForDetail.record_date)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedRecordForDetail(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition cursor-pointer"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Diagnosis
                </span>
                <h3 className="text-base font-semibold text-slate-900">
                  {selectedRecordForDetail.diagnosis || 'No Diagnosis specified'}
                </h3>
              </div>

              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Clinical Observations & Treatment Notes
                </span>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto">
                  {selectedRecordForDetail.notes || 'No clinical notes recorded.'}
                </div>
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const rec = selectedRecordForDetail
                      setSelectedRecordForDetail(null)
                      handleOpenEditModal(rec)
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-lg border border-teal-200 transition cursor-pointer"
                  >
                    <EditIcon className="w-3.5 h-3.5" />
                    <span>Edit Record</span>
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedRecordForDetail(null)}
                  className="px-4 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
export default MedicalRecordsPage
