import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react'
import { Card } from '../components/common/Card'
import { EmptyStatePlaceholder } from '../components/common/EmptyStatePlaceholder'
import {
  DocumentsIcon,
  TrashIcon,
  PlusIcon,
  SearchIcon,
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  InfoIcon,
  DownloadIcon,
  EyeIcon,
  UploadCloudIcon,
  FileTextIcon,
  ImageIcon,
} from '../components/common/Icons'
import { useAuth } from '../context/AuthContext'
import type { MedicalDocumentRow } from '../types'
import {
  fetchUserDocuments,
  uploadMedicalDocument,
  getDocumentSignedUrl,
  deleteMedicalDocument,
  validateDocumentFile,
  suggestDocumentType,
  DOCUMENT_TYPE_OPTIONS,
  type DocumentType,
} from '../services/medicalDocuments'

export const MedicalDocumentsPage: React.FC = () => {
  const { user } = useAuth()

  // Data states
  const [documents, setDocuments] = useState<MedicalDocumentRow[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)

  // Filter & Search states
  const [searchQuery, setSearchQuery] = useState('')
  const [selectedTypeFilter, setSelectedTypeFilter] = useState<string>('All')
  const [viewMode, setViewMode] = useState<'table' | 'cards'>('table')

  // Upload Modal states
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [selectedDocType, setSelectedDocType] = useState<DocumentType>('Lab Report')
  const [isDragging, setIsDragging] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  // Delete Confirmation Modal states
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false)
  const [documentToDelete, setDocumentToDelete] = useState<MedicalDocumentRow | null>(null)
  const [isDeleting, setIsDeleting] = useState(false)

  // Viewing/Downloading state (tracks which document is generating a signed URL)
  const [viewingDocId, setViewingDocId] = useState<string | null>(null)

  // 1. Fetch authenticated user's documents
  const loadDocuments = useCallback(async () => {
    if (!user) {
      setIsLoading(false)
      return
    }

    setIsLoading(true)
    setErrorMessage(null)

    try {
      const data = await fetchUserDocuments(user.id)
      setDocuments(data)
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'Failed to retrieve medical documents from database.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [user])

  useEffect(() => {
    let isMounted = true

    const fetchInitial = async () => {
      if (!user) {
        setIsLoading(false)
        return
      }

      setIsLoading(true)
      setErrorMessage(null)

      try {
        const data = await fetchUserDocuments(user.id)
        if (isMounted) {
          setDocuments(data)
        }
      } catch (err: unknown) {
        if (isMounted) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Failed to retrieve medical documents from database.'
          )
        }
      } finally {
        if (isMounted) {
          setIsLoading(false)
        }
      }
    }

    fetchInitial()

    return () => {
      isMounted = false
    }
  }, [user])

  // Helper: auto-dismiss success notification
  const triggerSuccess = (msg: string) => {
    setSuccessMessage(msg)
    window.setTimeout(() => {
      setSuccessMessage((prev) => (prev === msg ? null : prev))
    }, 4500)
  }

  // Open Upload Modal
  const handleOpenUploadModal = () => {
    setSelectedFile(null)
    setSelectedDocType('Lab Report')
    setUploadError(null)
    setIsDragging(false)
    setIsUploadModalOpen(true)
  }

  // Handle File Selection
  const handleFileChange = (file: File | null) => {
    if (!file) return
    const validation = validateDocumentFile(file)
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file format or size.')
      setSelectedFile(null)
      return
    }

    setUploadError(null)
    setSelectedFile(file)
    // Automatically suggest document category based on the file name
    const suggested = suggestDocumentType(file.name)
    setSelectedDocType(suggested)
  }

  // Drag & drop handlers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(true)
  }

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
  }

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const files = e.dataTransfer.files
    if (files && files.length > 0) {
      handleFileChange(files[0])
    }
  }

  // Handle Upload Form Submission
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      setUploadError('Authentication required. Please log in to upload files.')
      return
    }

    if (!selectedFile) {
      setUploadError('Please select a file to upload.')
      return
    }

    const validation = validateDocumentFile(selectedFile)
    if (!validation.valid) {
      setUploadError(validation.error || 'Invalid file.')
      return
    }

    setIsUploading(true)
    setUploadError(null)

    try {
      await uploadMedicalDocument({
        file: selectedFile,
        documentType: selectedDocType,
        userId: user.id,
      })

      setIsUploadModalOpen(false)
      setSelectedFile(null)
      triggerSuccess(`"${selectedFile.name}" was uploaded successfully.`)
      await loadDocuments()
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error ? err.message : 'An unexpected error occurred during upload.'
      )
    } finally {
      setIsUploading(false)
    }
  }

  // Handle Viewing or Downloading via Signed URL
  const handleViewOrDownload = async (doc: MedicalDocumentRow) => {
    setViewingDocId(doc.id)
    setErrorMessage(null)

    try {
      // Bucket is private - generate a short-lived signed URL (120 seconds)
      const signedUrl = await getDocumentSignedUrl(doc.file_path, 120)

      // Open signed URL in a new tab for private viewing / downloading
      window.open(signedUrl, '_blank', 'noopener,noreferrer')
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to generate secure signed link for document.'
      )
    } finally {
      setViewingDocId(null)
    }
  }

  // Open Delete Modal
  const handleOpenDeleteModal = (doc: MedicalDocumentRow) => {
    setDocumentToDelete(doc)
    setIsDeleteModalOpen(true)
  }

  // Handle Delete Confirmation
  const handleConfirmDelete = async () => {
    if (!user || !documentToDelete) return

    setIsDeleting(true)
    setErrorMessage(null)

    try {
      await deleteMedicalDocument(documentToDelete.id, documentToDelete.file_path, user.id)
      setIsDeleteModalOpen(false)
      const deletedName = documentToDelete.file_name
      setDocumentToDelete(null)
      triggerSuccess(`"${deletedName}" was deleted successfully.`)
      await loadDocuments()
    } catch (err: unknown) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Failed to delete medical document.'
      )
    } finally {
      setIsDeleting(false)
    }
  }

  // Category counts
  const counts = useMemo(() => {
    const res: Record<string, number> = {
      all: documents.length,
      lab: 0,
      prescription: 0,
      imaging: 0,
      discharge: 0,
      insurance: 0,
      other: 0,
    }

    documents.forEach((d) => {
      const type = (d.document_type || '').toLowerCase()
      if (type.includes('lab')) res.lab++
      else if (type.includes('prescrip') || type.includes('rx')) res.prescription++
      else if (type.includes('imag') || type.includes('scan') || type.includes('xray')) res.imaging++
      else if (type.includes('discharge')) res.discharge++
      else if (type.includes('insur') || type.includes('claim')) res.insurance++
      else res.other++
    })

    return res
  }, [documents])

  // Filtered documents
  const filteredDocuments = useMemo(() => {
    return documents.filter((doc) => {
      const matchesSearch =
        searchQuery === '' ||
        doc.file_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.document_type.toLowerCase().includes(searchQuery.toLowerCase())

      const matchesType =
        selectedTypeFilter === 'All' ||
        doc.document_type.toLowerCase() === selectedTypeFilter.toLowerCase()

      return matchesSearch && matchesType
    })
  }, [documents, searchQuery, selectedTypeFilter])

  // Format date safely
  const formatUploadDate = (isoStr?: string | null) => {
    if (!isoStr) return 'N/A'
    try {
      const d = new Date(isoStr)
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    } catch {
      return isoStr
    }
  }

  // Format bytes into human readable size
  const formatFileSize = (bytes?: number) => {
    if (!bytes || bytes <= 0) return ''
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  // Badge styling for document types
  const getDocumentTypeBadge = (type: string) => {
    const lower = (type || '').toLowerCase()
    if (lower.includes('lab')) {
      return 'bg-blue-50 text-blue-700 border-blue-200/80 ring-blue-600/10'
    }
    if (lower.includes('prescrip') || lower.includes('rx')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200/80 ring-emerald-600/10'
    }
    if (lower.includes('imag') || lower.includes('scan') || lower.includes('xray')) {
      return 'bg-amber-50 text-amber-700 border-amber-200/80 ring-amber-600/10'
    }
    if (lower.includes('discharge')) {
      return 'bg-purple-50 text-purple-700 border-purple-200/80 ring-purple-600/10'
    }
    if (lower.includes('insur') || lower.includes('claim')) {
      return 'bg-indigo-50 text-indigo-700 border-indigo-200/80 ring-indigo-600/10'
    }
    return 'bg-slate-50 text-slate-700 border-slate-200/80 ring-slate-600/10'
  }

  // Render appropriate file icon
  const renderFileIcon = (fileName: string, className = 'w-5 h-5') => {
    const lower = fileName.toLowerCase()
    if (lower.endsWith('.pdf')) {
      return (
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-rose-50 text-rose-600 border border-rose-200/70">
          <FileTextIcon className={className} />
        </div>
      )
    }
    if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg')) {
      return (
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-sky-50 text-sky-600 border border-sky-200/70">
          <ImageIcon className={className} />
        </div>
      )
    }
    return (
      <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-teal-50 text-teal-600 border border-teal-200/70">
        <DocumentsIcon className={className} />
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Medical Documents</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Store, view, and organize digital prescriptions, lab reports, imaging scans, and insurance policies.
          </p>
        </div>

        <button
          type="button"
          onClick={handleOpenUploadModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition shadow-xs cursor-pointer active:scale-98"
        >
          <PlusIcon className="w-4 h-4" />
          <span>Upload Document</span>
        </button>
      </div>

      {/* Global Alerts: Error */}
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

      {/* Global Alerts: Success */}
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

      {/* Private Bucket & Security Notice */}
      <div className="flex items-start gap-2.5 p-3.5 text-xs text-teal-900 bg-teal-50/70 border border-teal-200/70 rounded-xl">
        <InfoIcon className="w-4 h-4 shrink-0 text-teal-600 mt-0.5" />
        <div className="leading-relaxed">
          <span className="font-semibold">Private Storage Protected:</span> Files are stored inside the private{' '}
          <code className="bg-teal-100/80 px-1 py-0.5 rounded text-teal-950 font-mono text-[11px]">
            medical-documents
          </code>{' '}
          bucket under your authenticated ID folder (<code className="bg-teal-100/80 px-1 py-0.5 rounded text-teal-950 font-mono text-[11px]">&lt;user-id&gt;/</code>).
          Public URLs are disabled; documents are accessed strictly via short-lived signed URLs.
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Total Documents</span>
            <div className="p-2 bg-teal-50 text-teal-600 rounded-xl">
              <DocumentsIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-800">{counts.all}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Stored in private vault</p>
        </div>

        <div className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Lab Reports</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <FileTextIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-700">{counts.lab}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Diagnostic & blood tests</p>
        </div>

        <div className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Prescriptions</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-700">{counts.prescription}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Active & archived Rx</p>
        </div>

        <div className="p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Scans & Imaging</span>
            <div className="p-2 bg-amber-50 text-amber-600 rounded-xl">
              <ImageIcon className="w-4 h-4" />
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold text-amber-700">{counts.imaging}</p>
          <p className="text-[11px] text-slate-400 mt-0.5">X-Ray, MRI, CT scans</p>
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
            placeholder="Search by file name or document type..."
            className="w-full pl-9 pr-8 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
            >
              <CloseIcon className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Filter pills & Layout toggle */}
        <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 text-xs">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('All')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap ${
                selectedTypeFilter === 'All'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              All ({counts.all})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Lab Report')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap ${
                selectedTypeFilter === 'Lab Report'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Lab ({counts.lab})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Prescription')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap ${
                selectedTypeFilter === 'Prescription'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Prescriptions ({counts.prescription})
            </button>
            <button
              type="button"
              onClick={() => setSelectedTypeFilter('Imaging & Scan')}
              className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer whitespace-nowrap ${
                selectedTypeFilter === 'Imaging & Scan'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Imaging ({counts.imaging})
            </button>
          </div>

          <div className="flex items-center border border-slate-200 rounded-lg p-0.5 bg-slate-50">
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('cards')}
              className={`px-2.5 py-1 rounded text-xs font-medium transition cursor-pointer ${
                viewMode === 'cards'
                  ? 'bg-white text-slate-800 shadow-2xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Cards
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <Card>
          <div className="flex flex-col items-center justify-center py-16">
            <svg
              className="w-8 h-8 text-teal-600 animate-spin mb-3"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
              />
            </svg>
            <p className="text-sm font-medium text-slate-700">Loading Medical Documents...</p>
            <p className="text-xs text-slate-400 mt-1">
              Verifying your access credentials with Supabase
            </p>
          </div>
        </Card>
      ) : documents.length === 0 ? (
        <Card>
          <EmptyStatePlaceholder
            icon={<DocumentsIcon className="w-8 h-8" />}
            title="No Medical Documents Uploaded"
            description="Your medical document vault is empty. Securely store diagnostic lab results, prescriptions, imaging scans, and hospital records here."
            actionLabel="+ Upload Your First Document"
            onAction={handleOpenUploadModal}
            helperNote="Supported: PDF, JPG, PNG up to 10 MB"
          />
        </Card>
      ) : filteredDocuments.length === 0 ? (
        <Card>
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <SearchIcon className="w-8 h-8 text-slate-400 mb-2" />
            <h4 className="text-sm font-semibold text-slate-800">No matching documents</h4>
            <p className="text-xs text-slate-500 mt-1 max-w-sm">
              No documents matched your search query or filter. Try clearing the search or changing the filter.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('')
                setSelectedTypeFilter('All')
              }}
              className="mt-4 px-3.5 py-1.5 text-xs font-medium text-teal-700 bg-teal-50 border border-teal-200 rounded-lg hover:bg-teal-100 transition cursor-pointer"
            >
              Clear filters
            </button>
          </div>
        </Card>
      ) : viewMode === 'table' ? (
        /* Table View */
        <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  <th className="py-3 px-4">Document</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Uploaded</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredDocuments.map((doc) => {
                  const isProcessingView = viewingDocId === doc.id
                  return (
                    <tr
                      key={doc.id}
                      className="hover:bg-slate-50/60 transition group"
                    >
                      {/* File Name & Icon */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          {renderFileIcon(doc.file_name)}
                          <div className="min-w-0">
                            <p
                              className="font-medium text-slate-900 truncate max-w-xs sm:max-w-md"
                              title={doc.file_name}
                            >
                              {doc.file_name}
                            </p>
                            <p className="text-[10px] text-slate-400 font-mono truncate max-w-xs">
                              {doc.file_path}
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Document Type Badge */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ring-1 ${getDocumentTypeBadge(
                            doc.document_type
                          )}`}
                        >
                          {doc.document_type}
                        </span>
                      </td>

                      {/* Upload Date */}
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {formatUploadDate(doc.uploaded_at)}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleViewOrDownload(doc)}
                            disabled={isProcessingView}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100/80 border border-teal-200/80 rounded-lg transition cursor-pointer disabled:opacity-50"
                            title="Generate secure signed link to view/download"
                          >
                            {isProcessingView ? (
                              <svg
                                className="w-3.5 h-3.5 animate-spin text-teal-600"
                                fill="none"
                                viewBox="0 0 24 24"
                              >
                                <circle
                                  className="opacity-25"
                                  cx="12"
                                  cy="12"
                                  r="10"
                                  stroke="currentColor"
                                  strokeWidth="4"
                                />
                                <path
                                  className="opacity-75"
                                  fill="currentColor"
                                  d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                                />
                              </svg>
                            ) : (
                              <EyeIcon className="w-3.5 h-3.5 text-teal-600" />
                            )}
                            <span className="hidden sm:inline">
                              {isProcessingView ? 'Loading...' : 'View'}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenDeleteModal(doc)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition cursor-pointer"
                            title="Delete Document"
                          >
                            <TrashIcon className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Cards View */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDocuments.map((doc) => {
            const isProcessingView = viewingDocId === doc.id
            return (
              <div
                key={doc.id}
                className="flex flex-col justify-between p-4 bg-white border border-slate-200/80 rounded-2xl shadow-xs hover:border-slate-300 transition group"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-2.5">
                      {renderFileIcon(doc.file_name, 'w-5 h-5')}
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold border ring-1 ${getDocumentTypeBadge(
                          doc.document_type
                        )}`}
                      >
                        {doc.document_type}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenDeleteModal(doc)}
                      className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition cursor-pointer"
                      title="Delete Document"
                    >
                      <TrashIcon className="w-4 h-4" />
                    </button>
                  </div>

                  <h3
                    className="font-semibold text-sm text-slate-800 break-words line-clamp-2"
                    title={doc.file_name}
                  >
                    {doc.file_name}
                  </h3>

                  <p className="mt-1 text-[11px] text-slate-400 font-mono truncate">
                    {doc.file_path}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[11px] text-slate-400">
                    {formatUploadDate(doc.uploaded_at)}
                  </span>

                  <button
                    type="button"
                    onClick={() => handleViewOrDownload(doc)}
                    disabled={isProcessingView}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100/80 border border-teal-200/80 rounded-lg transition cursor-pointer disabled:opacity-50"
                  >
                    {isProcessingView ? (
                      <svg
                        className="w-3.5 h-3.5 animate-spin text-teal-600"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                        />
                      </svg>
                    ) : (
                      <DownloadIcon className="w-3.5 h-3.5 text-teal-600" />
                    )}
                    <span>{isProcessingView ? 'Opening...' : 'View / Download'}</span>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Upload Modal */}
      {isUploadModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-teal-50 text-teal-600 rounded-xl">
                  <UploadCloudIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Upload Medical Document</h3>
                  <p className="text-xs text-slate-500">
                    PDF, JPG, or PNG up to 10 MB stored in private vault
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (!isUploading) setIsUploadModalOpen(false)
                }}
                disabled={isUploading}
                className="p-1.5 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                <CloseIcon className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              {uploadError && (
                <div className="p-3 text-xs text-rose-800 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2">
                  <AlertCircleIcon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <div>
                    <strong className="font-semibold">Upload Error: </strong>
                    <span>{uploadError}</span>
                  </div>
                </div>
              )}

              {/* Drag and Drop Box */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Select File <span className="text-rose-500">*</span>
                </label>
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-xl transition cursor-pointer text-center ${
                    isDragging
                      ? 'border-teal-500 bg-teal-50/60'
                      : selectedFile
                      ? 'border-emerald-300 bg-emerald-50/30'
                      : 'border-slate-300 bg-slate-50/70 hover:bg-slate-100/50'
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        handleFileChange(e.target.files[0])
                      }
                    }}
                    className="hidden"
                  />

                  {selectedFile ? (
                    <div className="flex flex-col items-center">
                      {renderFileIcon(selectedFile.name, 'w-6 h-6')}
                      <p className="mt-2 text-xs font-semibold text-slate-800 max-w-xs truncate">
                        {selectedFile.name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {formatFileSize(selectedFile.size)} • Click or drop another to replace
                      </p>
                    </div>
                  ) : (
                    <>
                      <UploadCloudIcon className="w-8 h-8 text-slate-400 mb-2" />
                      <p className="text-xs font-semibold text-slate-700">
                        Drop your document here, or{' '}
                        <span className="text-teal-600 underline">browse</span>
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        Supports PDF, JPG, and PNG (Maximum 10 MB)
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Document Type Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Document Type <span className="text-rose-500">*</span>
                </label>
                <select
                  value={selectedDocType}
                  onChange={(e) => setSelectedDocType(e.target.value as DocumentType)}
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition cursor-pointer"
                >
                  {DOCUMENT_TYPE_OPTIONS.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-slate-400 mt-1">
                  Categorizing your document makes it easy to find in your health profile.
                </p>
              </div>

              {/* Privacy Info */}
              <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-[11px] text-slate-500 leading-relaxed">
                <strong>Storage policy:</strong> File will be saved to your private folder{' '}
                <code className="text-teal-700 font-mono text-[10px]">
                  {user?.id?.slice(0, 8)}.../&lt;unique-id&gt;
                </code>{' '}
                and can only be accessed with your login credentials.
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUploadModalOpen(false)}
                  disabled={isUploading}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={!selectedFile || isUploading}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isUploading && (
                    <svg
                      className="w-3.5 h-3.5 animate-spin text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                      />
                    </svg>
                  )}
                  <span>{isUploading ? 'Uploading to Storage...' : 'Upload Document'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {isDeleteModalOpen && documentToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="p-6">
              <div className="flex items-center gap-3 mb-4">
                <div className="flex items-center justify-center w-10 h-10 rounded-xl bg-rose-50 text-rose-600">
                  <TrashIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Delete Document</h3>
                  <p className="text-xs text-slate-500">Permanent removal from storage</p>
                </div>
              </div>

              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to permanently delete{' '}
                <strong className="text-slate-900 break-all">{documentToDelete.file_name}</strong>?
                This will delete the file from the private Storage bucket and remove its record from your health vault.
              </p>

              <div className="mt-4 p-3 bg-slate-50 border border-slate-200/80 rounded-xl text-[11px] text-slate-500 font-mono break-all">
                Storage path: {documentToDelete.file_path}
              </div>

              <div className="flex items-center justify-end gap-2.5 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    if (!isDeleting) {
                      setIsDeleteModalOpen(false)
                      setDocumentToDelete(null)
                    }
                  }}
                  disabled={isDeleting}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={isDeleting}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-xl transition shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isDeleting && (
                    <svg
                      className="w-3.5 h-3.5 animate-spin text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
                      />
                    </svg>
                  )}
                  <span>{isDeleting ? 'Deleting...' : 'Delete Document'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
